# Feature: Payroll Calculation, Approval, Payslips and Payment Facts

**Feature ID:** 29
**BrightPath feature:** BPA-PAYROLL
**Branch pattern:** `feature/29-payroll`
**Status:** Draft
**Created:** 2026-10-09
**Input:** A school pays its staff through an immutable, exact-money payroll ledger: a frozen cohort and source snapshot is calculated into provenance-bearing lines, approved by independent authority, issued as scoped payslips and bank exports, and only then, through separately admitted provider operations, initiated, accepted, settled, returned and reconciled as distinct facts.
**Graph tasks:** PRODUCT-D1-BPA-PAYROLL (spec) · PRODUCT-D2..D5-BPA-PAYROLL (implementation)
**Depends on:** Graph `requires` (generated from `docs/product/PRODUCT_DEVELOPMENT_TASKS.json`; a named D3 must be proved first): [feature-26](feature-26-native-session-custody.md) `PRODUCT-D3-BPA-NATIVE-SESSION-CUSTODY` (before this feature's D4/D5); [feature-52](feature-52-api-cohort-export.md) `PRODUCT-D3-BPB-API-COHORT-EXPORT` (before this feature's D4/D5); always GRAPH-SETUP, BLUEPRINT-SEMANTICS and this feature's own D1 to D2 to D3 chain. Functional context (informative, not graph edges): [BPA-EMPLOYMENT-RELATIONSHIPS](feature-17-employment-relationships.md) (versioned employment terms and compensation); [BPA-WORK-AND-LEAVE](feature-43-work-and-leave.md) (approved time and leave inputs); [BPA-NATIVE-SESSION-CUSTODY](feature-26-native-session-custody.md) (feature 26, audit atomicity, identifier contract and file custody); [BPB-API-COHORT-EXPORT](feature-52-api-cohort-export.md) (export generation and retrieval)
**Related:** Feature 32 BPA-RECRUITMENT (hiring conversion creates the employment and payee once) and feature 30 BPA-PRINCIPAL-CAPABILITIES (grants and exit fencing) are related, not prerequisites; BP-PAYROLL-APPROVAL-001, -BANK-EXPORT-001, -COHORT-001, -CORRECTION-001, -DOCUMENT-001, -EXACT-LINE-001 (AC-001, AC-002), -INPUT-VALIDATION-001, -PAYMENT-INITIATE-001, -PAYMENT-RECONCILE-001, -PAYMENT-RETURN-001, -PAYMENT-SETTLE-001, -PAYSLIP-ISSUE-001, -POLICY-001, -PRIVACY-001, -PROVIDER-ACCEPT-001; BP-CAND-0233..0240; BP-LEGAL-001, BP-EXPORT-GENERATE-001 (referenced); SHIPPING_SCOPE_DECISION item 5; CLAUDE.md rules 3, 5, 8 and the money/decimal invariant; ADR-006 (school scope)

---

## User Stories

### US-29.1: Payroll runs only on effective, authoritative rules and explicit inputs
**As a** payroll preparer at a school  
**I want** the calculation to refuse to run without an approved employer-country rule set, and to tell me exactly which inputs are missing, stale, conflicting or not permitted  
**So that** no wage is ever computed from sample constants, silently converted currency or an input coerced to zero

**Priority:** P1  
**Independent test:** Attempt a run with an expired tax table, then with a missing rounding rule, then with a negative earning where the policy forbids it, then with an input in a second currency; each refuses with per-line errors and the approved manual-recovery path.  
**Acceptance scenarios:** see ### US-29.1 under Acceptance Criteria

### US-29.2: A run freezes one cohort and calculates exact lines
**As a** payroll preparer and independent reviewer  
**I want** one frozen employee/payee cohort and source snapshot for a pay period, calculated into immutable content-addressed currency-bearing lines  
**So that** changing compensation, time, leave or payee data after the freeze can never alter an approved run or let an unlisted employee in

**Priority:** P1  
**Independent test:** Freeze a period, change an employee's compensation, calculate twice and replay once after a lost acknowledgement: the approved snapshot is unchanged, the changed source needs a new linked version and replay returns the same result.  
**Acceptance scenarios:** see ### US-29.2 under Acceptance Criteria

### US-29.3: Independent approval binds the exact cohort and calculation
**As a** second authorized approver  
**I want** to approve only the cohort and calculation hash I reviewed, and never my own preparation  
**So that** a source change after review invalidates the approval before any export exists

**Priority:** P1  
**Independent test:** As the preparer attempt to approve: denied. As a second approver approve, then change a source: the approval is invalidated and export is refused.  
**Acceptance scenarios:** see ### US-29.3 under Acceptance Criteria

### US-29.4: Payslips and bank exports are scoped documents, never proof of payment
**As a** employee, payroll preparer and auditor  
**I want** my payslip to show only my own approved figures, and exports to be content-addressed from the approved snapshot  
**So that** no document claims bank initiation or settlement, no unrelated employee or tenant sees compensation, and small-cohort aggregates cannot reveal an individual's pay

**Priority:** P1  
**Independent test:** Approve a run; an unrelated employee requests another's payslip (denied); generate the bank export (bytes bind the approved cohort, wages stay unpaid); probe a two-person aggregate from another purpose (denied or protected).  
**Acceptance scenarios:** see ### US-29.4 under Acceptance Criteria

### US-29.5: Payment is initiated, accepted, settled, returned and reconciled as distinct facts
**As a** finance approver and employee  
**I want** each payroll payment step to be recorded from authenticated provider or bank evidence only, per employee  
**So that** a file upload, an unsigned callback, a batch acceptance or a timeout can never mark wages paid, repeat a payment or charge another payee

**Priority:** P2  
**Independent test:** With a provider admitted in a sandbox profile: lose the initiation response (one intent, indeterminate), send an unsigned callback (rejected), accept a batch with one wrong-currency result (that employee unresolved), return one instruction (history kept, headroom conserved), time out a status (no blind repayment).  
**Acceptance scenarios:** see ### US-29.5 under Acceptance Criteria

### US-29.6: Corrections append linked versions and conserve remaining headroom
**As a** payroll approver  
**I want** late returns, retroactive rules and off-cycle runs to append new linked versions  
**So that** settled history is never edited in place, nothing conclusively paid is resent and remaining payable headroom is exact

**Priority:** P2  
**Independent test:** Replay a partially exported run with a late return and a retroactive rule change: a linked correction version appears, remaining headroom is exact and paid items are not resent.  
**Acceptance scenarios:** see ### US-29.6 under Acceptance Criteria

---

## Requirements

### Functional Requirements

- **FR-001** (BP-PAYROLL-APPROVAL-001): Review and approval MUST follow the configured separation of duties: a preparer cannot self-approve where the profile forbids it, and a second authorized approver MUST bind the exact cohort and calculation hash.
- **FR-002** (BP-PAYROLL-APPROVAL-001): A source change after review MUST invalidate the approval before any export; the approval record names who approved what version and when.
- **D29-APPROVER** (BP-PAYROLL-APPROVAL-001, PROVISIONAL, ledger BM-018): The approver of a payroll run, and of a run correction, MUST be a person the employer leaf-school has named for the approver family `payroll.run_approval` (feature 30 nomination, in force at the database time). The check reads the school of the stored run and is made again inside the transaction that records the approval; a refusal records nothing. The run request names no approver and no capability: such a field is refused as unknown, and every other per-run payroll check reads the stored payroll grant source, which admits nothing until it is bound. Self-approval stays refused where the profile requires separation (FR-001).
- **D29-OWN-WORK** (BP-PAYROLL-APPROVAL-001, PROVISIONAL, feature 30 FR-028): Nobody approves a payroll run, or a run correction, that they prepared, whatever `PAYROLL_SEPARATION_OF_DUTIES` says; the refusal is `payroll.self_approval_denied` and records nothing. Every version of a run has one preparer: only that person may open a linked version by a source change. A missing separation policy still refuses approval. CONFLICT FOR THE OWNER: FR-001 above lets the profile permit self-approval; the stricter rule is in force until the owner decides.
- **D29-GRANTS** (PROVISIONAL, feature 30 FR-072, OWNER-GRANT-001-PROVISIONAL-20261223): `payroll.prepare`, `payroll.approve`, `payroll.export`, `payroll.payment.initiate`, `payroll.reconcile` and `payroll.recovery` are held only by a stored named school grant to a staff member of that school, read at each request and for the stored run's school. The catalogue requires a second factor for each: this session's provider-verified one. An impersonated request is refused. `payroll.aggregate.read` has no holder and `payroll.payslip.read-own` is no grant: both stay refused here. A run request carries no rule set (D29-STORED-FIGURES).
- **D29-SELF-ID** (BP-PAYROLL-PAYSLIP-001 reading): the account that reads a payslip as its own is the one the stored staff record names at the freeze (a member the predecessor version froze keeps that version's). The `userId` a run request carries decides nothing.
- **D29-CORRECTION-APPROVED** (BP-PAYROLL-APPROVAL-001, FR-002): a run correction is approved only while the run it amends holds a current approval. After a source change invalidates that approval the correction is refused as `payroll.approval_stale` and nothing is recorded.
- **D29-STORED-FIGURES** (CTO ruling on ledger BM-200, finding 7a, PROVISIONAL): a payroll run takes no rule, rate, amount, currency or employee figure from its request. `POST /payroll/runs` names `organizationId`, `periodStart` and `periodEnd` only; `POST /payroll/runs/:runId/source-changes` names nothing beyond the run. Any other body field is refused as `payroll.request_field_refused` (422), never ignored, and nothing is stored. The server reads, under the tenant and school predicate: (a) the one approved pay rule version of that school in force for the whole period (PROVISIONAL: a tenant-wide set is not read); (b) the cohort, which is every staff member of the school with stored pay terms touching the period, each with exactly one approved version covering the whole period. Approved means a recorded approver and approval time; a stored row without them is not read. The run records the rule set row, and per member the pay terms version, the employment version and the content digest. No approved rule version is `payroll.rule_set_unavailable`; two that cover the period are `payroll.rule_set_ambiguous`; no terms is `payroll.cohort_empty`; two versions for one person are `payroll.cohort_duplicate`; terms that cover only part of the period are `payroll.pay_terms_unavailable`; each 422 records nothing, and a run never writes a rule set or pay terms. No product route authors or approves either record yet (owner question), so outside a test every run is refused. Proof: `backend/src/staff/payroll/payroll-stored-figures.spec.ts`.
- **D29-PERIOD-ONCE** (CTO rule on ledger BM-200, verifier findings M1 and M2, PROVISIONAL): a period is paid once, per tenant and employer school.
  - **D29-PERIOD-ONCE-001.** A linked run version supersedes the earlier versions of its period; it never adds to them. Payment initiation on a version instructs, per employee, only its net less the value of every instruction for that employee on the other runs of the same period that is not `RETURNED` (accepted, settled, indeterminate and unresolved value all count). Nothing left, or less than nothing, records no instruction and recovers nothing. An earlier instruction in another currency refuses the initiation (`payroll.run_period_currency_conflict`, 409) with nothing recorded. A superseded version gains no approval and no instruction: its approvals are invalidated, and the run revision compare-and-set refuses a write that read it before it closed.
  - **D29-PERIOD-ONCE-002.** A run whose period overlaps another run's period of the school without being equal to it is refused as `payroll.run_period_overlap` (409) and writes nothing, under concurrency too: the check runs in the transaction that writes the run, after a transaction advisory lock on the tenant and school. Initiation on a run stored before this rule that overlaps an instructed run of an unequal period is refused with the same code.
  - **D29-PERIOD-ONCE-003** (CTO rule, ledger BM-200): bank files are netted per instruction. A file lists, per employee, the version's net less the value of every instruction for that employee in the same period that is not `RETURNED`, on this version and the others. An employee with nothing left has no row. When an instruction exists and nothing is left for anyone, no file is generated (`payroll.period_already_instructed`, 409).
  - **D29-PERIOD-ONCE-004** (CTO rule, ledger BM-200): a stored pay amount belongs to one pay period, the one its pay rule names in `payFrequency`. A run pays only the share of the pay periods it covers. PROVISIONAL: the only frequency is `MONTHLY`, a pay period being a calendar month; a rule set that names no frequency, or another, freezes no run (`payroll.rule_set_unavailable`, 422), and a stored run frozen under such a rule set is neither instructed nor exported (same code). The share of each calculated earning, deduction, tax and contribution line is, per month touched, the amount owed through the run's last day less the amount owed before its first day, each being the monthly figure times the days elapsed over the days in that month, rounded down to the currency's minor unit; net is computed from those shares. Runs that divide a month therefore total exactly one monthly run while the terms and rules do not change. A period with a date that does not exist, or that ends before it starts, is refused (`payroll.run_period_invalid`, 422) and writes nothing.
  - **D29-PERIOD-ONCE-005** (PROVISIONAL, verifier B1): one payment channel per period. Initiation with something new to instruct is refused while any run of the period, this one included, holds a bank file (`payroll.period_bank_file_exists`, 409). A new bank file is refused while any run of the period, this one included, holds one (same code). Repeating an intent still answers with what it produced. No route withdraws a file.
  - **D29-RETURN-BOUND** (CTO rule, ledger BM-200; FR-019): a bank return binds to exactly one instruction. Its signed reference is `return:<returnId>:<instructionId>:<employeeId>:<amount>:<currency>`, each value taken from the stored instruction, so a reference that names another instruction, employee or amount records nothing (`payroll.provider_evidence_unauthenticated`, 422). A return already applied records nothing and is refused (`payroll.return_already_applied`, 409): the same return id a second time, the return id of another instruction of the school, or any second return of one instruction. Reconciliation records `RETURNED` only from evidence of the instruction's exact amount and currency (`payroll.return_reference_mismatch`, 422) and never a second return (`payroll.return_already_applied`); repeating one reconciliation id still answers as a replay.

  | Id | Criterion | Test |
  |----|-----------|------|
  | AC-PERIOD-ONCE-1 | After a source change the new version instructs only the difference; equal or lower net records no instruction; returned value is instructed again | `backend/src/staff/payroll/payroll-period-once.spec.ts` |
  | AC-PERIOD-ONCE-2 | An initiation racing the source change records nothing on the superseded version | same file |
  | AC-PERIOD-ONCE-3 | An unequal overlapping period is refused and writes nothing, also when two freezes race; an adjacent period is accepted | same file |
  | AC-PERIOD-ONCE-4 | A bank file lists only what is not already instructed, per instruction; with nothing left it is refused | same file |
  | AC-PERIOD-ONCE-5 | An earlier instruction in another currency refuses the later initiation with nothing recorded | same file |
  | AC-PERIOD-ONCE-6 | One month paid through four adjacent weekly runs totals the same as one monthly run; a rule set with no frequency freezes, instructs and exports nothing; an impossible or inverted period writes nothing | same file |
  | AC-PERIOD-ONCE-7 | One payment channel per period: no instruction beside a bank file, no second bank file, on the same version or a later one | same file |
  | AC-RETURN-BOUND-1 | A signed return is refused on another instruction or for another amount, and nothing changes | same file |
  | AC-RETURN-BOUND-2 | A return already applied is refused and nothing changes | same file |
  | AC-RETURN-BOUND-3 | A holder of only a stored `payroll.reconcile` grant records `RETURNED` through the reconciliation route from evidence of the instruction's exact amount; another amount and a second return are refused and write nothing | same file |

- **FR-003** (BP-PAYROLL-BANK-EXPORT-001): Export bytes MUST bind the approved payroll, account and currency cohort and a protected payee projection; producing or downloading them MUST NOT mark wages paid or prove bank acceptance.
- **FR-004** (BP-PAYROLL-BANK-EXPORT-001): Export generation and retrieval are separate operations, each re-authorizing the current caller, purpose and object; BrightPath does not implicitly become a payroll payment provider.
- **FR-005** (BP-PAYROLL-COHORT-001): A payroll run MUST freeze exactly one authorized employee/payee cohort, the employment and compensation versions, the approved time and leave inputs and the jurisdiction rule set for one pay period as an immutable source snapshot.
- **FR-006** (BP-PAYROLL-COHORT-001): A change to compensation, time, leave or payee scope after the freeze MUST NOT alter an approved snapshot; a stale source MUST require a new linked version and no unlisted employee may enter the run.
- **FR-007** (BP-PAYROLL-CORRECTION-001): Corrections, reversals, retroactive rules and off-cycle runs MUST append a new version linked to the prior one; settled history MUST never be edited in place.
- **FR-008** (BP-PAYROLL-CORRECTION-001): Replayed or duplicate export, timeout, partial batch success and late return MUST preserve exact remaining payable headroom and an owned reconciliation path, and a conclusively paid item MUST never be resent.
- **FR-009** (BP-PAYROLL-DOCUMENT-001): Only an approved snapshot MAY produce a scoped, content-addressed payslip or bank export; export success MUST NOT mark wages paid, and partial bank acknowledgement MUST retain per-payee indeterminate outcomes.
- **FR-010** (BP-PAYROLL-EXACT-LINE-001): Calculation MUST produce one immutable, content-addressed result binding the exact frozen cohort, source versions, rule/effective-date/rounding policy and every earning, benefit, employer contribution, employee deduction, tax and net amount as an explicit currency-bearing decimal line with rule and source provenance.
- **FR-011** (BP-PAYROLL-EXACT-LINE-001): No binary floating point and no mutable salary or balance field may take part; an independently computed boundary oracle MUST verify every line, replay or lost acknowledgement MUST return the same result, and a changed source MUST create a new linked version.
- **FR-012** (BP-PAYROLL-EXACT-LINE-001): Calculation MUST NOT approve the run, issue a payslip or export, initiate a provider instruction or mark any wage settled.
- **FR-013** (BP-PAYROLL-INPUT-VALIDATION-001): Every payroll input field and line MUST be validated under its declared sign, currency and conversion policy; a permitted signed correction is retained exactly and a prohibited negative value is refused.
- **FR-014** (BP-PAYROLL-INPUT-VALIDATION-001): An input in another currency MUST never be silently combined or converted; an unapproved cross-currency operation MUST refuse authoritative calculation, and missing, conflicting or stale inputs MUST return actionable per-line errors with nothing coerced to zero.
- **FR-015** (BP-PAYROLL-PAYMENT-INITIATE-001): Initiating a payroll payment MUST be a separately admitted provider or bank operation against approved instructions and exact account authority; producing an export MUST NOT implicitly activate a provider.
- **FR-016** (BP-PAYROLL-PAYMENT-INITIATE-001): A lost response MUST preserve one intent and an indeterminate state and MUST NOT create a duplicate wage payment (declared `ZERO_OR_ONE` effect cardinality, server-issued effect identity).
- **FR-017** (BP-PAYROLL-PAYMENT-RECONCILE-001): Each ambiguous or partial payment MUST be reconciled to an authoritative settled, returned or still-indeterminate state using current account and intent evidence; a provider timeout or late status MUST NOT authorize blind repayment.
- **FR-018** (BP-PAYROLL-PAYMENT-RECONCILE-001): Restricted recovery authority MUST persist despite staff exit or profile disable so a payment already initiated can still be reconciled.
- **FR-019** (BP-PAYROLL-PAYMENT-RETURN-001): An authenticated return or rejection MUST be recorded as a new exact financial fact that preserves the original initiation and settlement history, never silently charges another payee, and conserves value on replay.
- **FR-020** (BP-PAYROLL-PAYMENT-RETURN-001): A return MUST trigger the declared employee-safe recovery.
- **FR-021** (BP-PAYROLL-PAYMENT-SETTLE-001): Settlement MUST be recorded per employee and per instruction from conclusive authenticated evidence of value; batch acceptance MUST NOT mark every employee paid.
- **FR-022** (BP-PAYROLL-PAYMENT-SETTLE-001): Partial, wrong-currency, duplicate or contradictory results MUST remain individually attributable and unresolved amounts MUST stay visible.
- **FR-023** (BP-PAYROLL-PAYSLIP-ISSUE-001): A payslip MUST be a content-addressed, minimum-data projection issued only from the approved payroll version, naming exact currency and source version and exposed only to the employee concerned and authorized payroll roles.
- **FR-024** (BP-PAYROLL-PAYSLIP-ISSUE-001): A payslip MUST NOT claim bank initiation or settlement, and approval alone MUST NOT expose it to an unrelated employee.
- **FR-025** (BP-PAYROLL-POLICY-001): Payroll MUST remain disabled for an employer/country until an approved jurisdiction and employer profile supplies versioned earning, deduction, tax, contribution, leave and termination rules with effective dates, authoritative rates, rounding, currencies, calendars, filing/export obligations, approvers, provider/bank controls and recovery runbooks; this specification contains no valid tax percentage or pay formula.
- **FR-026** (BP-PAYROLL-POLICY-001): A calculation attempted with missing or expired employer-country earnings, tax, contribution, rounding or rule provenance MUST refuse an authoritative run, identify the missing inputs and expose the approved manual-recovery path; sample leave, tax, age or notice constants MUST NOT be used.
- **FR-027** (BP-PAYROLL-PRIVACY-001): Bank, tax, government and payslip data MUST be encrypted and minimized, excluded from logs and analytics and restricted to the exact payroll purpose.
- **FR-028** (BP-PAYROLL-PRIVACY-001): Payroll aggregates MUST NOT expose individual compensation through small cohorts, cross-purpose or cross-tenant filters; a probe from another purpose or tenant MUST be denied or receive approved disclosure protection.
- **FR-029** (BP-PAYROLL-PROVIDER-ACCEPT-001): Acceptance of the exact instruction batch MUST be recorded only from authenticated bank or provider evidence; a file upload response, an unsigned callback or the wrong environment MUST NOT mark acceptance.
- **FR-030** (BP-PAYROLL-PROVIDER-ACCEPT-001): Accepted instructions MUST remain distinct from settled payroll value.
- **FR-031** (all 15 `BP-PAYROLL-*` rows; `BP-GLOBAL-AC-013`): Every bound row carries register cells `BP_GLOBAL_AC_001` to `012` = `PENDING` and `013` = `APPLIES`; each `PENDING` cell blocks activation in every profile until the LB-06 review records `APPLIES` or `N/A:<decision-receipt-ref>`. The implementation MUST still meet AC-001 to AC-012 (in particular AC-002 malicious input without partial effect, AC-003 isolation across two tenants and sibling leaves, AC-004 one `intent_id` per freeze/approval/export/instruction, AC-006 exact decimal money and school-timezone pay periods, AC-007 encryption and redaction, AC-010 rehearsed migration rollback, AC-011 signals with owner and runbook, AC-012 mutation proof).
- **FR-032** (BP-PAYROLL-PAYMENT-INITIATE-001, BP-PAYROLL-BANK-EXPORT-001, BP-PAYROLL-APPROVAL-001): Approval, export generation/retrieval and payment initiation MUST require a fresh step-up (re-authentication or MFA within the last 15 minutes, per the OWNER-IDENTITY-001 ceremony when enabled) and MUST be rate-limited per verified principal and tenant through the shared `PostgresThrottlerStorage` (provisional: 10 approvals, 10 export generations and 5 initiation batches per principal per hour, on top of the global tiers; calibrated by LB-34); provider callbacks are throttled per provider identity, never per caller-supplied header.

### Global acceptance applicability (BP-GLOBAL-AC-013, generated from the register)

Every owned row carries the per-row cells of `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv` columns `BP_GLOBAL_AC_001..013`. Under BP-GLOBAL-AC-013 and PRODUCT_SPEC section 6 an `APPLIES` cell is discharged by this spec's FRs, Gherkin scenarios and Definition of Done (security/isolation in Data Ownership & Isolation and Security, Privacy & Offline; accessibility in UX Content; offline in Security, Privacy & Offline; operations in Observability & Operations; release in Release Status), and a `PENDING` cell is an open owner/reviewer disposition that blocks approval and activation of the row; it is never read as satisfied.

| Rows | Record kind / profile | `APPLIES` | `PENDING` |
|------|-----------------------|-----------|-----------|
| `BP-PAYROLL-APPROVAL-001`, `BP-PAYROLL-BANK-EXPORT-001`, `BP-PAYROLL-COHORT-001`, `BP-PAYROLL-CORRECTION-001`, `BP-PAYROLL-EXACT-LINE-001`, `BP-PAYROLL-PAYMENT-INITIATE-001`, `BP-PAYROLL-PAYMENT-RECONCILE-001`, `BP-PAYROLL-PAYMENT-RETURN-001`, `BP-PAYROLL-PAYMENT-SETTLE-001`, `BP-PAYROLL-PAYSLIP-ISSUE-001`, `BP-PAYROLL-PROVIDER-ACCEPT-001` | ATOMIC_REQUIREMENT / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |
| `BP-PAYROLL-DOCUMENT-001`, `BP-PAYROLL-INPUT-VALIDATION-001`, `BP-PAYROLL-POLICY-001`, `BP-PAYROLL-PRIVACY-001` | CONTROL_PREREQUISITE / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |

---

## Assumptions

- No payroll code exists in the repository today (`grep` finds payroll only in tests of unrelated modules). This feature specifies a new capability; the graph's D3/D4 write paths for BPA-PAYROLL are the neighbouring `backend/src/staff/**` and portal `pages/staff/**` files, so the new payroll module and pages are declared as `new_paths` in the anchors file and need the graph catalogue write boundary amended before implementation (see open items).
- Payroll is a full-scope row set: none of the 15 requirements is in lists A, B or C of FIRST_SCHOOL_PORTAL_V1, `BP-PAYROLL-001` stays disabled, no payment provider exists in V1 (manual cash and bank recording of school fees only) and HR records are explicitly not collected in V1. This specification is complete so that enablement later is an evidence task, not a redesign.
- This specification contains no tax percentage, pay formula, filing deadline or statutory rate; they come only from an approved employer-country profile (`BP-LEGAL-001`, `BP-PAYROLL-POLICY-001`).
- Employment terms, compensation versions and payee identity are owned by BPA-EMPLOYMENT-RELATIONSHIPS; approved time/leave inputs by BPA-WORK-AND-LEAVE; this feature consumes them as versioned snapshots.
- Money is stored as exact decimal with an ISO currency per line (`@db.Decimal`, serialized as a JSON string); the existing `exact-money` and `canonical-currency` decorators are reused. Currency conversion is never implicit.
- Provider and bank operations are admitted separately; this feature defines the provider-agnostic fact model. No M-Pesa, MTN MoMo, bank or other provider is assumed.
- Catalogue operation ids are assigned by LB-09; paths below are proposals.

## Edge Cases

- Employee joins, leaves, changes school or payee account inside the period: the frozen cohort decides; the change appears in the next version.
- A rule set becomes effective mid-period: lines resolve the rule by effective date per line, with provenance.
- Employee paid in a different currency from the school's: separate currency lines; no implicit conversion; cross-currency requires an approved conversion policy.
- Negative adjustment (clawback) where policy permits: retained exactly as signed; where it is forbidden: refused with a per-line error.
- Preparer is also the only approver in a very small school: separation is not waived without the owner's written decision with compensating controls (OWNER-GRANT-001 principle).
- Export file generated twice: identical bytes for identical snapshot; a second generation never creates a second payment.
- Provider returns amounts in the wrong currency or for an unknown payee: attributable unresolved item; no allocation to another employee.
- Late return after the period is closed: appended correction in the current period, linked to the original; history unchanged.
- Employee exits before settlement completes: restricted recovery authority and payslip access persist (`BP-BLUEPRINT-0243-R02`).
- Small cohort (for example two employees in a department) aggregate request: suppressed or protected per approved disclosure rule.
- Lost acknowledgement of approval: replay returns the same approval; a second approver cannot double-approve.

## Success Criteria

- **SC-001**: Every pay line in a calculation is a currency-bearing decimal with rule and source provenance; an independent boundary oracle matches 100 percent of earning, benefit, employer contribution, deduction, tax and net amounts and detects an injected float-rounding defect.
- **SC-002**: A calculation with missing or expired rule provenance produces 0 authoritative runs and lists every missing input; 0 sample constants are used anywhere.
- **SC-003**: After a post-freeze source change, 0 approved snapshots change and 0 unlisted employees enter a run.
- **SC-004**: A preparer self-approval attempt is denied 100 percent of the time and any post-review source change invalidates the approval before export.
- **SC-005**: Producing, downloading or re-producing an export marks 0 wages as paid; a lost initiation response creates exactly 1 intent and 0 duplicate payments.
- **SC-006**: Batch acceptance marks 0 employees settled; every partial, wrong-currency, duplicate or contradictory result stays individually attributable.
- **SC-007**: A cross-tenant, cross-purpose or small-cohort probe discloses 0 individual compensation values and logs/analytics contain 0 compensation values.
- **SC-008**: All 16 acceptance entries bound to this feature (one Gherkin scenario per distinct AC id) have an executable anchor in each of the four implementation tasks D2-D5 and a `SPEC-CASE requirement-trace` row in D1; `features/anchors/BPA-PAYROLL.json` and `check_specs.py` agree row for row.
- **SC-009**: No claim of enablement, availability or release-readiness is made by this feature; its Release Status section is the only statement of profile standing, and it is derived from `FIRST_SCHOOL_PORTAL_V1` and the owner decisions of 2026-10-07.

---

## Data Ownership & Isolation

Payroll data is the most sensitive tenant data class in the platform: compensation, bank, tax and government identifiers.

| Rule | Requirement |
|---|---|
| **Tenant and school scope** | Every payroll table has `tenant_id` and the employer leaf-school (ADR-006 group-root, one-school-per-leaf topology) scope; every read, count and write carries both predicates explicitly because backend Prisma uses `service_role` and bypasses RLS. A group-root authority never implies leaf payroll access. |
| **Purpose partition** | Payroll purpose is distinct from HR, finance-fees and reporting purposes. A capability for one purpose never reads another. |
| **Roles and capabilities** | Proposed capability names (the final operation ids and capability vocabulary come from the backend catalogue, LB-09, never from this table), each granted per employer school and effective-dated: `payroll.prepare`, `payroll.approve`, `payroll.export`, `payroll.payment.initiate`, `payroll.reconcile`, `payroll.payslip.read-own`. Role labels (owner, platform admin, principal, finance) create no payroll authority. |
| **Separation of duties** | Preparer and approver are different principals where the profile requires it; the approval binds the cohort and calculation hashes. |
| **Employee self-service** | An employee reads only their own approved payslips; relationship, not rank, authorizes. |
| **Operator** | The platform operator holds no payroll capability and cannot read payroll content. |
| **Delegation ceiling** | A grantor cannot delegate a payroll capability wider than their own, outside their school or without MFA/step-up where the profile demands it. |
| **Exit** | At staff exit, configured access is fenced at the effective boundary but authorized payslip access and restricted payment-recovery authority persist. |
| **Aggregates** | Aggregates apply the approved small-cohort suppression and never cross tenants. |

---

## Key Entities

- **Payroll rule set**: versioned jurisdiction/employer rules with effective dates, rates, rounding, calendars, provenance (authority, document, version, approver).
- **Payroll run**: one pay period for one employer school; states `DRAFT`, `FROZEN`, `CALCULATED`, `APPROVED`, `EXPORTED`, `CLOSED`; versioned and linked.
- **Source snapshot / cohort member**: frozen employee, employment version, compensation version, time/leave inputs, payee.
- **Calculation result**: immutable, content-addressed, lines with currency, rule id and source provenance.
- **Payroll line**: earning, benefit, employer contribution, employee deduction, tax, net; exact decimal + ISO currency.
- **Approval**: approver, cohort hash, calculation hash, timestamp, validity.
- **Payslip / bank export**: content-addressed documents with scope and purpose.
- **Payment instruction / provider acceptance / settlement / return / reconciliation**: distinct facts keyed by employee and instruction, each with authenticated evidence reference.
- **Correction / off-cycle version**: linked to the prior version; carries remaining payable headroom.
- **Payee account**: protected bank details (encrypted), verified and effective-dated.

---

## API Requirements

Proposed operations (no payroll route exists today; `catalogue_operation_id` assigned by LB-09; all disabled in FIRST_SCHOOL_PORTAL_V1). DTOs are class-validator validated with unknown fields rejected; money is an exact decimal string plus ISO currency; lists paginate at most 100 per page; effectful operations declare `ZERO_OR_ONE` or a bounded per-employee graph and are idempotent by `intent_id` with a bound `idempotency_key`; public/auth-adjacent endpoints and provider callbacks are rate limited.

| Operation | Method and path (proposed) | Auth / predicate | Result and error codes |
|---|---|---|---|
| Freeze run cohort | `POST /payroll/runs` | `payroll.prepare` + tenant + employer school | 201 run + snapshot digest; 409 stale source or `payroll.run_period_overlap` (D29-PERIOD-ONCE-002); 422 `payroll.run_period_invalid` (D29-PERIOD-ONCE-004); 422 rule set missing/expired (`payroll.rule_set_unavailable`); body is `organizationId` and the period only (D29-STORED-FIGURES) |
| List/read runs | `GET /payroll/runs`, `GET /payroll/runs/:id` | `payroll.prepare`/`approve` + scope | paginated; non-disclosing 404 |
| Calculate | `POST /payroll/runs/:id/calculations` | `payroll.prepare` | content-addressed result; 422 per-line input errors (`payroll.input_invalid`); replay returns same result |
| Approve | `POST /payroll/runs/:id/approvals` | `payroll.approve`, principal != preparer | 200 approval binding hashes; 403/409 self-approval or stale hash |
| Issue payslips | `POST /payroll/runs/:id/payslips` | `payroll.export` | per-employee documents |
| Read payslip | `GET /payroll/payslips/:id` | relationship: own employee, or payroll role | 404 non-disclosing otherwise |
| Generate bank export | `POST /payroll/runs/:id/bank-exports` | `payroll.export`, approved snapshot only | file reference via NestJS file capability; never marks paid |
| Initiate payment | `POST /payroll/runs/:id/payment-instructions` | `payroll.payment.initiate` + admitted provider op | 202 intent; indeterminate on lost response; 409 duplicate with different digest |
| Record acceptance | `POST /payroll/payment-instructions/:id/acceptances` | authenticated provider evidence only | 401/422 unsigned or wrong environment |
| Record settlement / return | `POST /payroll/payment-instructions/:id/settlements`, `.../returns` | provider evidence | per-employee facts |
| Reconcile | `POST /payroll/payment-reconciliations` | `payroll.reconcile` (restricted, survives exit) | settled/returned/indeterminate |
| Correct / off-cycle | `POST /payroll/runs/:id/corrections` | `payroll.prepare` + approval | linked version; headroom exact |

Callbacks are authenticated and signed; they never share the user-facing routes. Errors use the single error envelope (feature 25).

### Cross-spec API conventions (features/README.md, items 1 to 7)

Route paths in this file are relative to the global `/api/v1` prefix (`backend/src/app-setup.ts`). Effectful mutations carry the `Idempotency-Key` header (SECURITY_SPEC 1.5; the existing `IdempotencyInterceptor` also accepts the legacy `X-Idempotency-Key`) plus a body `intent_id`, both bound to `catalogue_operation_id`, actor/scope and semantic digest. An error code here that is not already in `DOMAIN.CATEGORY.SPECIFIC` form is a working label that feature 53 registers in that form in `backend/src/common/errors/error-codes.ts`; statuses come from `ERROR_STATUS_MAP` (no `206`, no `423`). An operation the active profile does not admit answers the single registered disabled-operation response before any domain read (today `503 RELEASE_AUTHORITY_UNAVAILABLE` from `ReleaseAdmissionGuard`; target `404 RELEASE.OPERATION.DISABLED`, and `503 RELEASE.AUTHORITY.UNAVAILABLE` only while the release authority is unavailable, decided O-53-4), and clients discriminate by `code`, never by HTTP status. Target lists are keyset-paginated, default 25 and at most 100 per page; an existing offset-paged route inventoried in this file is current state to migrate, not the target. Any rate limit named here is a provisional planning value applied as a per-route `@Throttle` override on the shared `PostgresThrottlerStorage` tiers (short 5 per 1 s, medium 30 per 10 s, long 120 per 60 s; SECURITY_SPEC 1.2), with counters shared across instances, fail-closed on counter-store failure, `429` with `Retry-After` and no existence leak, calibrated by LB-34.

## Screen Requirements

**Portal (MUI v7), desktop-first admin workflow** under `/portal/staff/payroll/*` (none in V1; navigation shows only proposed-ENABLED list-A operations):
- *Payroll runs*: table (period, status, cohort size, totals by currency) with filter and pagination; states loading skeleton, empty ("No payroll runs yet"), error alert with correlation id, denied (no capability), offline (explicit "payroll needs a connection").
- *Run workspace*: stepper Freeze -> Calculate -> Review -> Approve -> Export -> Pay -> Reconcile; per-line input errors listed with the field, the source and the approved fix (no auto-zero); calculation review shows lines with rule/source provenance and currency.
- *Approval dialog*: displays cohort hash and calculation hash, requires a different principal.
- *Documents*: payslip preview (own data only), export generation, with the text "Export is not payment".
- *Payment status board*: per employee: instructed, accepted, settled, returned, indeterminate, with unresolved amounts totalled per currency.
- *Employee view*: "My payslips" (read-only).
Accessibility: WCAG 2.2 AA, keyboard-complete tables and steppers, 4.5:1 contrast, status not colour-only, screen-reader summaries for totals. Payroll is portal-only; native shows only "My payslips" if a later profile admits it.

---

## Data Model Requirements

**Scope columns and delivery path (cross-spec conventions 8, 9 and 18).** Every tenant-scoped table this file proposes or changes (parent, child, fact, event, grant and projection tables alike) carries `tenant_id` and, when school-scoped, the ADR-006 leaf `organization_id`, with composite same-scope foreign keys, even where a row below lists only its distinguishing columns; a `NULL` `organization_id` is never a wildcard, and a table without `tenant_id` must name a proposed closed catalogue class with server-derived scope and independent review. A row below that omits these columns is a defect, not an exemption. Migrations go only through `supabase/migrations/` with RLS enabled; because no D2-D5 task in `PRODUCT_DEVELOPMENT_TASKS.json` declares `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` or `packages/**`, delivering any table, column or regenerated client here needs the catalogue-level GRAPH-TASKS rebind first (graph scope rejects undeclared paths; `new_paths` does not widen it).

All tables are tenant-scoped (`tenant_id`, employer leaf `organization_id` (ADR-006)), RLS enabled, migrations only in `supabase/migrations/` (reversible, expand/contract); existing generated Supabase types are not hand-edited.

- `payroll_rule_sets(id, tenant_id, organization_id (ADR-006 leaf; NULL only for a tenant-wide rule set, matched by an explicit IS NULL predicate and never read as a wildcard), country_code, version, effective_from, effective_to, provenance_ref, rounding_policy, status)`
- `payroll_runs(id, tenant_id, organization_id, period_start, period_end, version, parent_run_id, status, cohort_digest, snapshot_digest, currency_set)`
- `payroll_cohort_members(run_id, employee_id, employment_version_id, compensation_version_id, payee_account_id, inputs_digest)`
- `payroll_calculations(id, run_id, version, content_digest, rule_set_id, created_by)` and `payroll_lines(calculation_id, employee_id, kind, amount numeric(20,4), currency char(3), rule_id, source_ref)` - amounts exact `Decimal`, serialized as strings.
- `payroll_approvals(run_id, approver_id, cohort_digest, calculation_digest, status)` with `unique(tenant_id, run_id, calculation_digest, approver_id)` and a CHECK/trigger that `approver_id` differs from the run's preparer where the profile requires separation
- `payroll_runs` carries `unique(tenant_id, organization_id, period_start, period_end, version)`; `payroll_instructions` carries `unique(tenant_id, intent_id)` and `unique(tenant_id, run_id, employee_id, correction_version)` so one employee cannot receive two live instructions for one run version; `payroll_lines.amount` has no float column anywhere and every fact table is append-only (`BEFORE UPDATE OR DELETE` trigger raising an error)
- `payslips(id, run_id, employee_id, content_digest, file_ref)`, `payroll_exports(id, run_id, content_digest, file_ref)` - content addressed; `file_ref` via NestJS file capability only.
- `payroll_instructions(id, run_id, employee_id, intent_id, effect_id, amount, currency, state)`, `payroll_provider_evidence(id, instruction_id, kind, authenticated_ref)`, `payroll_settlements`, `payroll_returns`, `payroll_reconciliations` - append-only facts.
- `payroll_corrections(id, run_id, parent_calculation_id, kind, headroom_remaining)`
- `payee_accounts(id, tenant_id, employee_id, encrypted_account, verified_at, effective_from/to)` using the existing encryption service; no plaintext bank data in logs or analytics.

Existing `staff.salary`, `staff.bank_account_number`, `staff.tax_pin`, `staff.national_id` (see Blueprint Reconciliation C3) are NOT inputs to payroll: payroll reads versioned compensation and protected payee records instead, and the legacy columns are frozen read-restricted pending BPA-EMPLOYMENT-RELATIONSHIPS migration.

---

## Security, Privacy & Offline

**Threats.** Self-approval and approval of stale data; float or conversion errors; coerced inputs; export mistaken for payment; forged provider callbacks; duplicate payments on retry; payroll data in logs or analytics; cross-tenant or small-cohort disclosure; bank-detail theft; insider read after exit; replay of a payment instruction.

**Controls.** Content-addressed snapshots and hashes; separation of duties; exact decimals with an independent oracle; per-line validation; signed/authenticated provider evidence and environment binding; durable idempotency and `ZERO_OR_ONE` effect; encryption of bank/tax data and exclusion from logs/analytics; suppression for small cohorts; tenant+school predicates on every query; restricted reconciliation authority.

**PII classes.** Compensation, bank accounts, tax pins, government identifiers, leave/health-adjacent inputs: all restricted/confidential.

**Audit events (atomic with the transition per `BP-AUDIT-ATOMICITY-001`).** Rule set activation, freeze, calculation, approval/invalidations, export generation/retrieval, instruction initiation (pre-attempt durable before any provider request), acceptance, settlement, return, reconciliation, correction, denied access. Sensitive reads/exports fail before disclosure if the receipt cannot be retained.

**Offline-capable portion.** None. Payroll is online-only in every profile at present: an authoritative calculation, approval or provider operation requires connectivity and authoritative publication; nothing is cached or queued. Recovery point: all acknowledged facts are server-held; unsaved form input is lost with the tab and the UI says so.

---

## Non-Functional Requirements

**Performance (proposed targets, replaced by measured profile evidence under LB-33/LB-34; no figure here is a claim).** Calculation for 150 staff completes as a durable job within 60 s p95 on the production database and 5,000 employees in chunks of at most 500 within 15 minutes; `GET /payroll/runs` and `GET /payroll/payslips/:id` p95 <= 500 ms server time; approval and export p95 <= 2 s excluding file generation; list endpoints paginate at most 100; the run workspace first render <= 4 s on the constrained desktop network named by OWNER-UX-001.

**Scale.** Up to 150 employees per school in V1 limits; design supports 5,000 per tenant batch by chunked, idempotent jobs; concurrency controlled by run-level compare-and-set.

**Availability / RPO / RTO.** Server RPO per LB-32; a payroll job that dies is reclaimed by another instance (lease + CAS) and revalidates authority before any effect. Platform RPO/RTO are evidence-gated (OWNER-OPS-001-TARGETS): no RPO or RTO figure is stated until 7 green backup nights and one real-artifact restore on the production project exist; afterwards RTO 4 h / RPO 24 h are targets claimable only while the backup heartbeat is green (no more than 26 h since the last success), the latest real-artifact restore receipt is no more than 35 days old and the school keeps paper registers and receipt books, and the RTO is replaced by the measured staging-drill value plus 50 percent.

**Localisation.** Multiple currencies and minor-unit rules per currency; local calendars/pay frequencies from the rule set; dates in the school timezone; English-only UI in V1 with keys for later locales; RTL-ready logical layout.

**Accessibility.** WCAG 2.2 AA.

**Data retention.** Payroll facts are retained for the employer-country statutory period named in the legal matrix (no default number here); legal hold supersedes deletion; payslips remain available to the employee after exit for the same period.

---

## Observability & Operations

- **Logs:** structured, redacted; never compensation, bank or tax values; operation, run id (opaque), outcome and correlation id only.
- **Metrics:** `payroll_calculation_total{outcome}`, `payroll_approval_denied_total{reason}`, `payroll_export_total`, `payroll_instruction_indeterminate_total`, `payroll_unresolved_amount{currency}` (aggregate only, suppressed for small cohorts), `payroll_job_lease_expired_total`.
- **Alerts** (proposed defaults, OPEN item 6): indeterminate instruction older than 24 hours (warning) or 72 hours (page), or older than the admitted provider's documented settlement window if shorter; callback authentication failure (distinct redacted alert, `BP-BLUEPRINT-0280-R02` pattern); unresolved amount after settlement window; any payroll value found in logs by the scrub test; approval invalidated after export attempt.
- **Traces:** one span per operation with run id and correlation id.
- **Audit:** as in Security.
- **Runbooks:** "reconcile ambiguous payroll payment", "late return after period close", "provider/bank callback failures", "restore payroll from backup and re-verify hashes", "manual payroll fallback when rules are missing".
- **Support tooling:** support can see run state and counts, never amounts or payee data; break-glass access is time-bound, approved and alerted.

---

## Failure Modes & Recovery

| Failure | Detection | User-visible behaviour | Idempotency / reconciliation | Recovery |
|---|---|---|---|---|
| Rule set missing/expired | policy check | Run refused with missing inputs and manual path | none (no effect) | Approve rule set, rerun |
| Source changes after freeze | digest mismatch | "New version required" | linked new version | Re-freeze, recalculate, re-approve |
| Calculation job worker dies | lease expiry | Run shows "calculating" then completes | another instance claims expired generation, revalidates authority, same result | Automatic |
| Duplicate approve/export request | intent + digest | Same result | idempotent replay | None |
| Lost initiation response | timeout | Instruction shows indeterminate | one intent, one effect id | Reconcile by authenticated status |
| Provider timeout / late status | callback or poll | No repayment prompt | reconcile to settled/returned/indeterminate | Restricted reconciliation |
| Partial batch success | per-employee results | Per-employee status | per-item replay | Resolve unresolved items individually |
| Late return | authenticated return | Correction offered | linked correction, headroom exact | Employee-safe recovery |
| Concurrent edit of employee data | compare-and-set | Stale warning | no lost update | Refresh |
| Revoked access mid-flow | next boundary check | Action removed | initiated provider effect enters restricted reconciliation | New grant |
| Audit write fails | atomic failure | Operation fails closed (reversible) / new effects stop (post-initiation) | durable pre-attempt fact then reconcile | Restore audit path |

---

## Rollout, Migration & Feature Flags

- **Gating:** all payroll operations are absent/denied in FIRST_SCHOOL_PORTAL_V1; enablement needs: approved employer-country rule set, legal matrix entry (LB-08), counsel on payroll data, admitted provider/bank operation, owner receipt. Kill-switch per operation; disabling never removes reconciliation authority.
- **Migration order (expand/contract):** (1) add payroll tables and encrypted payee storage; (2) add read-only compensation snapshots from BPA-EMPLOYMENT-RELATIONSHIPS; (3) freeze legacy `staff.salary/bank/tax` columns read-restricted; (4) enable calculation in sandbox profile; (5) enable documents; (6) enable provider operations last. Every migration reversible.
- **Data import:** existing school payroll history is not imported by default; if the owner decides to import opening balances it uses a reviewed, hash-verified import that creates opening-balance versions, never edits.
- **Rollback:** disable operation flags; never delete facts; corrections append.
- **Release order:** D2 policy-input boundary -> D3 primitives -> D4 journeys -> D5 acceptance.

---

## Dependencies, Risks & Open Questions

**Upstream:** BPA-EMPLOYMENT-RELATIONSHIPS, BPA-WORK-AND-LEAVE, BPB-API-COHORT-EXPORT, BPB-PROVIDER-MONEY-MESSAGES-IDENTITY (provider admission), BPA-NATIVE-SESSION-CUSTODY (audit atomicity). **Downstream:** finance reports, staff exit, tax filing.

| Risk | Mitigation |
|---|---|
| Statutory rules wrong or stale | No defaults; approved effective-dated rule sets with provenance; refuse otherwise |
| Float or rounding drift | Exact decimals; independent boundary oracle |
| Export treated as payment | Separate facts; UI copy; tests |
| Compensation leak via aggregates | Suppression + disclosure rules + probes |
| Legacy staff columns used | Frozen read-restricted; payroll reads versioned snapshots |
| Solo school lacks a second approver | Owner decision with compensating controls; never silently waived |
| Provider admission delayed | Payroll can run to export (manual bank upload) without provider |

**Open questions.** (Each is now answered in "Decisions applied 2026-10-09" at the end of this section, which governs over any older open label or recommended default here; owner-only items stay open.) (1) Which employer country and rule authority? Owner after LB-04-FACTS. (2) Payroll in a controlled first release at all? Owner (currently no). (3) Which provider/bank operation, if any, is admitted first? Owner/provider lane. (4) Retention period per country: counsel (LB-08). (5) Amend graph write paths for the payroll module: engineering lead. (6) OPEN: alert thresholds for indeterminate instructions, step-up freshness and the FR-032 rate limits; recommended defaults 24 h warning / 72 h page, 15 minutes, and 10/10/5 per principal per hour; owner: engineering lead with the payroll owner, due before D3.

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
- **LB-34** (DECIDED-PENDING-EVIDENCE). Rate-limit calibration: every provisional per-operation throttle a spec introduces (04, 08, 24, 28, 29 FR-032, 44, 54, 59, 64, 68, 69 FR-012, 75, 84, 89) plus the live tiers. **Decided value:** Adopt each spec's stated value as the provisional planning value, implemented as a per-route @Throttle override read from configuration, on the shared PostgresThrottlerStorage across Vercel instances, fail-closed on counter-store failure, answering 429 with Retry-After and a neutral body. Live tiers stay short 5/1 s, medium 30/10 s, long 120/60 s. Calibration rule: after the LB-34 staging load run a value may be lowered freely and raised only by a recorded decision citing the measurement; final values are frozen in the release receipt. Named values: alumni writes 20/min per principal and 300/h per tenant (44); payroll 10/10/5 per principal per hour (29); LMS offline preload 10/h and renewals 30/h per principal (69); provider prompts 3 per payer per 10 min, 30 per tenant per min, payouts/mandates 10 per approver per hour (75); barcode lookups 60/min per principal (59). Evidence that changes it: the LB-34 staging load run (150 staff on one address, credential-stuffing test).
- **OPS-ALERTING-THRESHOLDS** (DECIDED-PENDING-EVIDENCE). Alert thresholds and on-call routes introduced by specs (README item 'alert thresholds under OPS-ALERTING-001'): 03, 05, 09, 16, 23, 28, 29, 33, 36, 38, 55, 56, 63, 64, 66, 68, 73, 78, 82, 83, 86, 91, 93, 95, 96. **Decided value:** Adopt each spec's stated recommended default as the provisional threshold, routed through the OPS-ALERTING-001 stack (Checkly plus Pushover default, Better Stack fallback) to the solo on-call owner. Invariant breaches page at a threshold of one and are never tuned away: publication without consent read or public projection without PUBLISHED record (03), double open loan for one copy (23), any job_effect_duplicate_total increment (95), any admission without a capability owner or impersonation row without expires_at (82), any committed audit-write failure (03). Age/ratio alerts start at the spec defaults (for example 09: 1 h/24 h indeterminate, 10 min outbox, 2 school days untriaged; 56: provider-effect indeterminate ticket 15 min, page 4 h, payment-class 1 h; 95: pending > 10 min, 3 lease losses in 1 h, lag > 2x interval; 96: accept failures > 5 per invitation per hour or 3x trailing rate; 82: cross-scope denials > 5x trailing 7-day hourly mean, minimum 20/h; 28: > 20 denials per class in 15 min or 3x median after a generation change; 38: open uncertain handover 10 min; 63: stale cue 5 school days; 91: conflicted component 10 school days as a rule value). Evidence that changes it: alert volume and false-positive rate over staging and the 28-day observation window (only age/ratio thresholds may move; invariant pages stay at one).
- **LB-04-FACTS** (OWNER-ONLY). Which real school pilots first and in which country (11, 28 Q1, 29 Q1, 62 Q2, 74, 49 Q2, 24)? **Decided value:** Owner-only fact: name the school's country by 2026-10-16 and its legal identity by 2026-10-23. Everything else (timezone, currency, language, jurisdiction, regulator) derives from it or comes from the principal. Until then no production cohort, and LB-07, LB-08, LB-29 and the cohort fields cannot finish. Stays open, owner-only.
- **PROFILE-R1-ENVELOPE** (OWNER-ONLY). PROFILE-R1 approval of FIRST_SCHOOL_PORTAL_V1 and the ADR-007 signed envelope, including TRUST-R1/R2 receipts and signer identities (39 Q1, 80, 08). **Decided value:** Content as amended by LB-05 (LB-10, ADR-007-A1..A7), subject to reconciliation with the second blind LB-06-K14 review (the more conservative outcome stays): 54 rows, or 55 if the reviewer splits enrolment (J-C25), or 46 without the academic policy by 2026-11-06. The receipts are owner acts: TRUST-R1 by 2026-10-30, R1 after the reconciled second review (target 2026-11-06 to 2026-11-13), TRUST-R2 by 2026-11-16, R2 2026-11-20, plus the boot-root and release-approver keys. Until signed, ADR-007 stays Proposed and no row is ENABLED. Stays open, owner-only.
- **O-19-3** (DECIDED). Whether any payment provider operation is ever admitted (19, 25 Q3, 29 Q3, 73, 75). **Decided value:** None in release 1 (manual cash and bank only; provider credentials absent from release environments). A later admission names country, currency, product, version and account, with sandbox and controlled-live receipts, under an OWNER-PROVIDER-001 amendment and OWNER-COMMERCIAL-001 cost ownership.
- **O-29-2** (DECIDED). Payroll in a controlled first release? **Decided value:** No; payroll is outside FIRST_SCHOOL_PORTAL_V1. Employer country and rule authority are chosen when a payroll profile is planned after LB-04-FACTS.
- **O-81-3** (DECIDED-PENDING-EVIDENCE). Are RTO 4 h / RPO 24 h approved? **Decided value:** Evidence-gated targets only: no RPO or RTO statement until 7 green backup nights and one real-artifact restore on the production project; then claimable only while the heartbeat is green (<= 26 h) and the restore receipt is <= 35 days old with paper dual-running; RTO replaced by the measured drill value plus 50 percent. Evidence that changes it: the 7 nights and the restore receipt (earliest about 2026-12-01).
- **OWNER-ONLY-ACTIONS** (OWNER-ONLY). Owner-only actions these decisions depend on (not decidable by an agent). **Decided value:** Money, contracts, counsel, secrets, merges, GitHub billing, naming the school and per-change GE approvals stay the owner's acts, with the dates in the record (first: off-site dump copy by 2026-10-10 21:17 CDT; country by 2026-10-16; legal identity by 2026-10-23; TRUST-R1 by 2026-10-30). Stays open, owner-only.

### Decisions applied 2026-12-23: no stored payee accounts (J167)

Decided by the CTO under the owner's delegation of 2026-12-23 (owner-decisions record O81): **payroll payee accounts are not stored; the payroll export carries the staff id only.** This block governs over older wording in this file: the "protected payee projection" of FR-003, the "employee/payee cohort" and "payee scope" of FR-005 and FR-006, the payee data of the cohort member and of US-29.2, the **Payee account** key entity, `payee_account_id` and `payee_accounts(...)` in Data Model Requirements, and the bank-account part of FR-027 (tax, government and payslip data keep FR-027 in full). It replaces the earlier plan to keep the bank export disabled until a payee capture workflow exists. It enables no operation: the export stays behind its profile and owner admission.

- **D29-NOPAYEE-001.** No payroll operation accepts, reads or writes a payee account, account number, account mask or account reference. A run member carries none, and a request that sends `payeeAccountId` is refused (D29-STORED-FIGURES). The older table `payroll_payee_accounts` and the column `payroll_cohort_members.payee_account_id` stay; no stored row is moved or rewritten; the column accepts NULL and new members leave it NULL.
- **D29-NOPAYEE-002.** A member's `employeeId` is the id of a current staff record of the run's tenant and employer school. An unknown, malformed, other-tenant, sibling-school or deleted staff id gets one identical 404 before anything is written, at freeze and again inside the write transaction. The id is stored in the database's own spelling, so one person cannot enter a cohort twice under two spellings.
- **D29-NOPAYEE-003.** A linked version keeps a member already frozen in its predecessor without re-reading the staff record (a leave or transfer does not erase frozen history); a member new to the version is checked as in D29-NOPAYEE-002.
- **D29-NOPAYEE-004.** A payroll bank file identifies each person by staff id only: its columns are `staff_id,currency,net_amount` (the cohort-export payroll bank file has the same three). Amounts stay exact decimal text, hostile cells stay neutralised, and the bytes stay sealed at rest.

Acceptance criteria (each with its test):

| Id | Criterion | Test |
|----|-----------|------|
| AC-J167-1 | A school with no payee account freezes, calculates, approves and exports a run | `backend/src/staff/payroll/payroll-no-payee-account.spec.ts` |
| AC-J167-2 | No payee account is read or written anywhere in that path, and a request carrying one is refused | same file |
| AC-J167-3 | Unknown, malformed, other-tenant, sibling-school and deleted staff ids get the same 404 and write nothing | `backend/src/staff/payroll/payroll-payee-injection.spec.ts` |
| AC-J167-4 | Ids are stored canonically and two spellings of one person are refused as a duplicate | `payroll-payee-injection.spec.ts` |
| AC-J167-5 | A linked version keeps an already frozen member who has since left, and checks a new one | `payroll-no-payee-account.spec.ts` |
| AC-J167-6 | The bank file columns are `staff_id,currency,net_amount` in both export paths | `payroll-no-payee-account.spec.ts`, `backend/src/export/cohort-export-fr-008-fr-009-fr-010.spec.ts` |
| AC-J167-7 | The database accepts a new cohort member with no payee account | PGlite probe recorded in `docs/evidence/cloud-item-j167-report.json` |

---

## Testing Strategy & Quality Gates

| Layer | What is proved | Anchor home |
|---|---|---|
| Unit (policy helper) | Rule-set presence/expiry, input-validation matrix, no-constant rule | D2 `backend/src/common/graph-payroll-policy-helper.spec.ts` (new, with the new helper `graph-payroll-policy-helper.ts`) |
| Integration (real PostgreSQL) | Cohort freeze immutability, exact decimal calculation with an independent oracle, approval hash binding, document content addressing, payment fact ledger, correction headroom | D3 `backend/src/staff/payroll/*.spec.ts` (new), `staff-offboarding.helper.spec.ts` (declared) |
| Contract | OpenAPI and generated clients carry decimals as strings with ISO currency; payroll operations absent from the V1 profile projection | D3 (shared contract suite) |
| Component / page | Run workspace, input-error list, approval dialog, document and privacy states | D4 `apps/portal/src/tests/pages/staff/payroll/*.test.tsx` (new) |
| Journey (server) | Initiate -> accept -> settle -> return -> reconcile -> correct with lost responses and replays | D4 `payroll-payment.journey.spec.ts` (new) |
| Acceptance | All 16 entries end to end | D5 `backend/src/common/graph-payroll-acceptance.spec.ts` (new) |
| Security | IDOR/tenant/school/cross-purpose probes; small-cohort suppression; scrub test for logs and analytics | D3-D5 |
| Load | Calculation job at the profile limit and chunked batch at 5,000 employees (durable job, lease/CAS) | CI performance lane (evidence, not a threshold in this file) |

**Gates:** canonical backend verification `run` then `check`; `bash scripts/ci-local-gates.sh` (tsc gate, because ts-jest is transpile-only); coverage 99/99/99/81; `openapi-freshness`; semgrep ratchet (no float arithmetic on money, no payroll value in log calls, no use of legacy staff pay columns); god-file caps (services 200, controllers 150, portal 300); Playwright axe checks for the portal pages; spec-clause gates.

**Mutation proof:** for each anchor revert the guarded behavior (hash binding, decimal arithmetic, authenticated-evidence check, headroom conservation), watch fail, restore, watch pass.

---

## DevSecOps & Supply Chain

**STRIDE.** Spoofing: forged provider callback (signature + environment binding). Tampering: edited calculation after approval (hash binding; append-only facts). Repudiation: atomic audit with actor and version. Information disclosure: compensation in logs, aggregates, exports, errors (scrub test, suppression, non-disclosing 404). Denial of service: huge batch (chunked durable jobs, caps, rate limits). Elevation: preparer approves own run; role label grants payroll (capability only; separation of duties).

**OWASP mapping.** API1 BOLA and API3 property-level authorization (employee reads own only), API5 function-level authorization, API6 sensitive business flows (payment initiation: idempotent, rate limited, step-up), API10 unsafe consumption of provider callbacks; ASVS V4, V6 cryptography (bank-data encryption), V8, V11 business logic.

**Tooling.** New semgrep rules in `.claude/semgrep/brightpath-invariants.yml`: money arithmetic with `Number`/float; payroll value passed to logger/analytics; direct Supabase calls for payroll; ratchet must not grow. Secrets: provider credentials only in the provider custody lane (never in code), rotated per runbook; encryption keys via the existing encryption service. Dependencies: a decimal library (for example `decimal.js`) only if Prisma Decimal is insufficient - licence, maintenance and CVE review and lockfile entry required; no payroll SaaS SDK. SBOM and signed-release impact: none until a provider SDK is admitted. Least privilege: reconciliation reads use a narrow role; support has no amount access.

---

## Code Quality & Consistency

Layering: controller (DTO + Swagger) -> service -> helpers per concern (`payroll-cohort.helper`, `payroll-calculation.helper`, `payroll-approval.helper`, `payroll-documents.helper`, `payroll-payment.helper`) keeping services at most 200 lines and controllers at most 150. Errors via `DomainException` with registered codes (`payroll.rule_set_unavailable`, `payroll.input_invalid`, `payroll.approval_stale`, `payroll.instruction_indeterminate`). Reuse: `common/exact-money.decorator.ts`, `common/canonical-currency.decorator.ts`, `common/iso-currency.ts`, `common/encryption.service.ts`, `common/interceptors/idempotency.interceptor.ts`, `common/natural-key-lock.helper.ts`, `common/organization-scope.helper.ts`, `staff/staff-organization-scope.helper.ts`, `staff/staff-offboarding*.helper.ts`, `finance/bank-transfer-*` patterns for idempotent bank operations (study, do not copy fee logic). Naming follows `*.helper.ts`, `*.service.ts`. Portal pages stay under 300 lines each (extract to components). Generated code untouched. Sibling consistency: identical vocabulary for intent/effect/reconciliation with features 25 and 26, finance collection and exports.

---

## UX Content, Design System & Accessibility

Web only (MUI v7, `sx`/`styled()`, existing tokens): Stepper for the run workflow, DataGrid-style tables with keyboard navigation, Alert for per-line errors, Dialog for approval with an explicit hash summary, Chips for statuses. Information architecture: Payroll sits under Staff in the portal; nothing appears unless the operation is enabled. Microcopy is plain and says what to do: "Payroll cannot run: the tax table for this country has expired. Ask your payroll owner to upload the current approved table, or use the manual payroll procedure." / "Export is not payment. Wages are marked paid only after the bank confirms each employee." / "We are checking this payment. Please do not pay again." Amounts always show currency; negative values show a sign and a word. Localisation: currency formats and minor units per currency, local dates; English-only UI in V1 with keys; RTL-ready logical layout. Low bandwidth: paginated tables, no heavy charts on the run page. WCAG 2.2 AA: keyboard stepper, focus management in dialogs, contrast 4.5:1, status not colour-only, screen-reader summaries of totals; tested with axe in Playwright and manual NVDA passes.

---

## Compliance & Data Governance

**Data classes.** Compensation, bank account, tax pin, national id, leave/time inputs: restricted personal data of employees, including possibly minors under apprenticeship rules. **Minimisation.** Payslips and exports carry only the fields the purpose needs; payee projections mask account numbers. **Lawful basis / consent.** Employment contract and legal obligation per the employer-country legal matrix (`BP-LEGAL-001`, LB-08); no default basis here. **Retention and deletion.** Statutory retention from the matrix; legal hold supersedes; deletion of payroll facts only by approved rights handling; payslips stay readable to the former employee for the retention period. **Subject access / export.** Employee can access their own payslips and payroll facts; exports follow `BP-EXPORT-001` authorization. **Cross-border.** Bank/provider flows may cross borders; the matrix must name residency and transfer basis before enablement. **Processor obligations.** Supabase/Vercel remain processors; any bank/provider is a separately contracted processor named in the profile. **Audit trail.** Atomic audit facts, sensitive-read receipts. Links: LB-08, OWNER-PROVIDER-001, `BP-PRIVACY-RIGHTS-001`.

---

## Documentation & Support

Swagger decorators on every payroll operation, regenerated `backend/openapi.json` and both client projections; payroll guide for school finance staff ("Run, review, approve, export, pay, reconcile") and an employee guide ("Reading your payslip"); runbooks listed under Observability; release notes state that payroll is disabled in the first release; update `docs/architecture/RBAC.md` with the payroll capabilities; update `PLATFORM_INVARIANTS_SPEC.md` with clauses for exact money lines, export-is-not-payment and restricted reconciliation authority; training material for the payroll approver; support routes with correlation-id lookup and no amount visibility.

---

## Blueprint Reconciliation

BLUEPRINT.md 8.4 (Payroll candidate, lines 1920-1956) is the source: eight `ACCEPTED` future-specification candidates (BP-CAND-0233..0240), plus the PRODUCT_SPEC atomic requirements derived from them (initiate, accept, settle, return, reconcile, payslip, bank-export). Blueprint approval is not canonical until the captured independent review exists.

### Source spans

| Candidate | BLUEPRINT.md lines | Section | Owning requirement | Reviewed outcome | Disposition |
|---|---|---|---|---|---|
| `BP-CAND-0233` | 1920-1925 | 8. Staff & HR Management > 8.4 Payroll candidate > Independent proof | `BP-LEGAL-001` | Payroll activation requires effective authoritative calculation rules. | ACCEPTED |
| `BP-CAND-0234` | 1926-1930 | 8. Staff & HR Management > 8.4 Payroll candidate > Independent proof | `BP-PAYROLL-COHORT-001` | A payroll run freezes one authorized cohort and source snapshot. | ACCEPTED |
| `BP-CAND-0235` | 1931-1933 | 8. Staff & HR Management > 8.4 Payroll candidate > Independent proof | `BP-PAYROLL-EXACT-LINE-001` | Payroll line arithmetic is exact and provenance-bearing. | ACCEPTED |
| `BP-CAND-0236` | 1934-1938 | 8. Staff & HR Management > 8.4 Payroll candidate > Independent proof | `BP-PAYROLL-INPUT-VALIDATION-001` | Invalid payroll inputs remain explicit rather than coerced. | ACCEPTED |
| `BP-CAND-0237` | 1939-1941 | 8. Staff & HR Management > 8.4 Payroll candidate > Independent proof | `BP-PAYROLL-APPROVAL-001` | Payroll approval requires independent configured authority and current sources. | ACCEPTED |
| `BP-CAND-0238` | 1942-1946 | 8. Staff & HR Management > 8.4 Payroll candidate > Independent proof | `BP-EXPORT-GENERATE-001` | Payslip/export issuance cannot claim payroll settlement. | ACCEPTED |
| `BP-CAND-0239` | 1947-1951 | 8. Staff & HR Management > 8.4 Payroll candidate > Independent proof | `BP-PAYROLL-CORRECTION-001` | Payroll correction preserves settled history and remaining headroom. | ACCEPTED |
| `BP-CAND-0240` | 1952-1956 | 8. Staff & HR Management > 8.4 Payroll candidate > Independent proof | `BP-PAYROLL-PRIVACY-001` | Payroll data and aggregates cannot reveal unauthorized compensation. | ACCEPTED |

### Contradictions and resolutions

| # | BLUEPRINT.md / source statement | Conflicts with | Resolution | Status |
|---|---|---|---|---|
| C1 | BLUEPRINT.md 8.4: `BP-PAYROLL-001` "remains disabled until an approved jurisdiction/employer profile supplies..." and "contains no valid tax percentages or pay formulas" | SHIPPING_SCOPE_DECISION item 5 requires complete HR/payroll families | Consistent: the family is fully specified; activation is evidence-gated; nothing numeric is invented | Resolved |
| C2 | BLUEPRINT.md 8.4 item 5: BrightPath "does not implicitly become a payroll payment provider" | PRODUCT_SPEC has initiate/accept/settle/return operations | Initiation exists only as a separately admitted provider/bank operation; export never initiates | Resolved |
| C3 | BLUEPRINT.md 8.4 item 2: "never use ... a mutable salary/balance field" | Repo: `staff.salary Decimal(15,2)`, `bank_account_number`, `tax_pin`, `national_id` on the `staff` table and `update-staff.dto.ts` | Payroll must not read or extend these; they are frozen read-restricted and migrated by BPA-EMPLOYMENT-RELATIONSHIPS | OPEN (decision owner: BPA-EMPLOYMENT-RELATIONSHIPS; implementation task D3) |
| C4 | FIRST_SCHOOL_PORTAL_V1 section 5: staff accounts do not collect national ID or HR records, and finance does not collect bank account numbers in V1 | Repo staff form fields exist | Fields are disabled in the V1 UI/API by profile; payroll is disabled | OPEN until profile-driven discovery lands (decision LB-12) |
| C5 | Payment providers: profile section 8 says none, manual cash/bank fee recording only | PRODUCT_SPEC payroll payment rows | Disabled and undiscoverable in V1; spec retained for later profile | Resolved (profile section 8) |
| C6 | AC `BP-BLUEPRINT-0233-R01` (under BP-LEGAL-001) restates `BP-PAYROLL-POLICY-AC-001` | Duplicate criterion in two requirements | Single scenario here, bound to BP-PAYROLL-POLICY-001; BP-LEGAL-001 keeps its own binding in feature 26 | Resolved |
| C7 | Graph write paths for this package are `backend/src/staff/**` and portal `pages/staff/**` | New payroll module and pages are outside them | Anchors for greenfield tests are `new_paths`; catalogue write boundary to be amended | OPEN (catalogue reconciliation of decision anchors `PRODUCT-D3-BPA-PAYROLL::decision` and `PRODUCT-D4-BPA-PAYROLL::decision` in PRODUCT_DEVELOPMENT_PLAN.md; owner: engineering lead) |

---

## Acceptance Criteria (Gherkin)

### US-29.1 — Payroll runs only on effective, authoritative rules and explicit inputs

#### Scenario: BP-PAYROLL-INPUT-VALIDATION-AC-001: For each field and line, apply its declared sign, currency and conversion policy

*   **Given** inputs per field and line, each with a declared sign, currency and conversion policy
*   **When** the inputs include a permitted signed correction, an input in another currency, a missing value, a conflicting value, a stale value, a prohibited negative value and an unapproved cross-currency operation
*   **Then** the permitted signed correction is retained exactly as signed
*   **And** the other-currency input is never silently combined or converted
*   **And** the missing, conflicting, stale, prohibited-negative and unapproved cross-currency cases refuse authoritative calculation with actionable per-line errors
*   **And** nothing is coerced to zero
*   **And** the outcome is recorded against `BP-PAYROLL-INPUT-VALIDATION-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-PAYROLL-POLICY-AC-001: Attempt pay calculation with missing/expired employer-country

*   **Given** an employer school in a country whose payroll rule set may be missing, expired or approved
*   **And** a two-tenant, two-sibling-school fixture with separately constructed preparer, second approver, employee, unrelated employee and cross-tenant actors
*   **When** a preparer attempts to calculate pay for an employer-country profile whose earnings, tax, contribution, rounding or rule provenance is missing or expired
*   **Then** the authoritative run is refused
*   **And** the response identifies each missing input
*   **And** the approved manual-recovery path is exposed (manual payroll fallback runbook), and no sample constant is substituted
*   **And** a control case whose rule provenance is complete, current and approved is not refused for missing provenance
*   **And** the outcome is recorded against `BP-PAYROLL-POLICY-AC-001` and its evidence appears in the Test Coverage Map

---

### US-29.2 — A run freezes one cohort and calculates exact lines

#### Scenario: BP-PAYROLL-COHORT-AC-001: Freeze a pay period then change compensation/time/leave/payee scope

*   **Given** a pay period with an authorized cohort of employees, each with versioned employment terms and an eligible payee
*   **And** a two-tenant, two-sibling-school fixture with separately constructed preparer, second approver, employee, unrelated employee and cross-tenant actors
*   **When** a pay period is frozen and then compensation, time, leave or payee scope changes
*   **Then** the approved snapshot remains immutable
*   **And** a stale source requires a new linked version
*   **And** no employee outside the frozen list can enter the run, even if hired or reactivated after the freeze
*   **And** the outcome is recorded against `BP-PAYROLL-COHORT-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-PAYROLL-EXACT-LINE-AC-001: Calculate earnings, employer contributions, deductions, tax and net as currency-bearing decimal

*   **Given** a frozen cohort and an effective approved rule set with a stated rounding policy
*   **And** a two-tenant, two-sibling-school fixture with separately constructed preparer, second approver, employee, unrelated employee and cross-tenant actors
*   **When** earnings, employer contributions, deductions, tax and net are calculated for a boundary-heavy fixture (rounding thresholds, mid-period rule change, multiple currencies)
*   **Then** every line is a currency-bearing decimal and no float is used
*   **And** an independent boundary oracle detects a deliberately injected float-rounding defect
*   **And** each line resolves its effective rule and source
*   **And** the outcome is recorded against `BP-PAYROLL-EXACT-LINE-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-PAYROLL-EXACT-LINE-AC-002: The authorized calculation actor obtains one content-addressed result binding the exact frozen

*   **Given** an authorized calculation actor, a frozen cohort and an approved rule set
*   **When** the actor calculates the run
*   **Then** one content-addressed result is returned binding the exact frozen cohort, source versions, rule/effective-date/rounding policy and each currency-bearing line
*   **And** independently computed boundary cases verify every earning, benefit, employer contribution, deduction, tax and net amount
*   **And** missing, conflicting or stale inputs, or policy-invalid signed or cross-currency inputs, refuse under the declared validation policy
*   **And** replay or a lost acknowledgement returns the same result, while a changed source requires a new linked version
*   **And** calculation does not approve the run, issue a payslip or export, initiate a provider instruction or mark any wage settled
*   **And** the outcome is recorded against `BP-PAYROLL-EXACT-LINE-AC-002` and its evidence appears in the Test Coverage Map

---

### US-29.3 — Independent approval binds the exact cohort and calculation

#### Scenario: BP-PAYROLL-APPROVAL-AC-001: Preparer attempts forbidden self-approval or source changes after review

*   **Given** a calculated payroll run prepared by one actor and reviewable by another with the approval capability
*   **And** a two-tenant, two-sibling-school fixture with separately constructed preparer, second approver, employee, unrelated employee and cross-tenant actors
*   **When** the preparer attempts to approve their own run, and separately a source changes after review
*   **Then** self-approval is denied where the profile forbids it
*   **And** the post-review source change invalidates the approval before export
*   **And** a second authorized approver binds the exact cohort and calculation hash
*   **And** the outcome is recorded against `BP-PAYROLL-APPROVAL-AC-001` and its evidence appears in the Test Coverage Map

---

### US-29.4 — Payslips and bank exports are scoped documents, never proof of payment

#### Scenario: BP-PAYROLL-BANK-EXPORT-AC-001: Export bytes bind the approved payroll/account/currency cohort and protected payee projection

*   **Given** an approved payroll with payee bank details held under protected custody
*   **And** a two-tenant, two-sibling-school fixture with separately constructed preparer, second approver, employee, unrelated employee and cross-tenant actors
*   **When** the export is produced and downloaded
*   **Then** its bytes bind the approved payroll, account and currency cohort and the protected payee projection
*   **And** producing or downloading them never marks wages paid or proves bank acceptance
*   **And** retrieval re-authorizes the current caller, purpose and object
*   **And** the outcome is recorded against `BP-PAYROLL-BANK-EXPORT-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-PAYROLL-DOCUMENT-AC-001: Only approved snapshot can produce a scoped content-addressed payslip/bank export

*   **Given** an approved payroll snapshot and an export request
*   **And** a two-tenant, two-sibling-school fixture with separately constructed preparer, second approver, employee, unrelated employee and cross-tenant actors
*   **When** a payslip and a bank export are requested for an unapproved snapshot, then for an approved snapshot, and the bank acknowledges only part of the batch
*   **Then** only the approved snapshot produces a scoped, content-addressed payslip or bank export
*   **And** export success cannot mark any wage paid
*   **And** the partial bank acknowledgement retains per-payee indeterminate outcomes
*   **And** the outcome is recorded against `BP-PAYROLL-DOCUMENT-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-PAYROLL-PAYSLIP-ISSUE-AC-001: Payroll approval does not expose a payslip to an unrelated employee

*   **Given** an approved payroll version containing several employees
*   **When** an unrelated employee requests another employee's payslip, and the owner views their own
*   **Then** approval alone does not expose a payslip to the unrelated employee
*   **And** the projection names the exact currency and source version
*   **And** it never claims bank initiation or settlement
*   **And** the outcome is recorded against `BP-PAYROLL-PAYSLIP-ISSUE-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-PAYROLL-PRIVACY-AC-001: Probe payslip, bank/tax export and small-cohort aggregates from another purpose/tenant

*   **Given** payroll data in tenant A and a requester with a different purpose, a different tenant and a small cohort filter
*   **And** a two-tenant, two-sibling-school fixture with separately constructed preparer, second approver, employee, unrelated employee and cross-tenant actors
*   **When** a requester probes a payslip, a bank or tax export and small-cohort aggregates from another purpose and from another tenant
*   **Then** each probe is denied or receives approved disclosure protection
*   **And** no personal compensation appears in logs or analytics
*   **And** the outcome is recorded against `BP-PAYROLL-PRIVACY-AC-001` and its evidence appears in the Test Coverage Map

---

### US-29.5 — Payment is initiated, accepted, settled, returned and reconciled as distinct facts

#### Scenario: BP-PAYROLL-PAYMENT-INITIATE-AC-001: An export cannot implicitly activate a provider

*   **Given** an approved run and a payroll export, with no payroll provider admitted
*   **When** the export is produced, and separately an admitted provider operation is initiated and its response is lost
*   **Then** the export does not implicitly activate a provider
*   **And** the lost response preserves one intent and an indeterminate state
*   **And** no duplicate wage payment is created on retry
*   **And** the outcome is recorded against `BP-PAYROLL-PAYMENT-INITIATE-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-PAYROLL-PAYMENT-RECONCILE-AC-001: Provider timeout and late status never authorize blind repayment

*   **Given** an initiated payment whose provider status timed out, with the preparer since offboarded and the payroll profile disabled
*   **When** a late provider status arrives and reconciliation is requested
*   **Then** the timeout and late status never authorize blind repayment
*   **And** reconciliation uses current account and intent evidence
*   **And** the restricted recovery authority persists despite staff exit or profile disable
*   **And** the outcome is recorded against `BP-PAYROLL-PAYMENT-RECONCILE-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-PAYROLL-PAYMENT-RETURN-AC-001: A returned instruction does not erase original initiation/settlement history or silently charge

*   **Given** a settled instruction that the bank later returns
*   **When** the authenticated return is recorded, and then replayed
*   **Then** the original initiation and settlement history is preserved
*   **And** no other payee is silently charged
*   **And** replay conserves value
*   **And** the declared employee-safe recovery is triggered
*   **And** the outcome is recorded against `BP-PAYROLL-PAYMENT-RETURN-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-PAYROLL-PAYMENT-SETTLE-AC-001: Batch acceptance cannot mark every employee paid

*   **Given** an accepted instruction batch with per-employee provider results
*   **And** a two-tenant, two-sibling-school fixture with separately constructed preparer, second approver, employee, unrelated employee and cross-tenant actors
*   **When** the provider returns batch acceptance followed by partial, wrong-currency, duplicate and contradictory per-employee results
*   **Then** batch acceptance does not mark every employee paid
*   **And** each result stays individually attributable
*   **And** unresolved amounts remain visible per currency
*   **And** the outcome is recorded against `BP-PAYROLL-PAYMENT-SETTLE-AC-001` and its evidence appears in the Test Coverage Map

#### Scenario: BP-PAYROLL-PROVIDER-ACCEPT-AC-001: A file upload response, unsigned callback or wrong environment cannot mark acceptance

*   **Given** an initiated payroll instruction batch awaiting provider evidence
*   **And** a two-tenant, two-sibling-school fixture with separately constructed preparer, second approver, employee, unrelated employee and cross-tenant actors
*   **When** a file-upload response, an unsigned callback and a callback from the wrong environment each claim acceptance
*   **Then** none of them marks the batch accepted
*   **And** an authenticated acceptance of the exact instruction batch is recorded as acceptance only
*   **And** accepted instructions remain distinct from settled payroll value
*   **And** the outcome is recorded against `BP-PAYROLL-PROVIDER-ACCEPT-AC-001` and its evidence appears in the Test Coverage Map

---

### US-29.6 — Corrections append linked versions and conserve remaining headroom

#### Scenario: BP-PAYROLL-CORRECTION-AC-001: Replay a partial export with late return and a retroactive rule

*   **Given** a partially exported and partially settled run
*   **When** the export is replayed, a late return arrives and a retroactive rule applies
*   **Then** a linked correction or off-cycle version is appended
*   **And** remaining payable headroom is conserved exactly
*   **And** no conclusively paid item is resent and settled history is not edited in place
*   **And** the outcome is recorded against `BP-PAYROLL-CORRECTION-AC-001` and its evidence appears in the Test Coverage Map

---

## Test Coverage Map

One row per `ac_map` entry of every graph task; the same rows, in the same order, are in `features/anchors/BPA-PAYROLL.json`. D1 rows are specification traces; D2-D5 rows are executable. Anchors whose file is not in the task's declared write paths are listed under `new_paths` in the anchors file and in the open items of this feature.

| Scenario | Task | Requirement | AC | Executable anchor |
|---|---|---|---|---|
| BP-PAYROLL-APPROVAL-AC-001: Preparer attempts forbidden self-approval or source changes after review | D1 | `BP-PAYROLL-APPROVAL-001` | `BP-PAYROLL-APPROVAL-AC-001` | `SPEC-CASE requirement-trace` |
| BP-PAYROLL-BANK-EXPORT-AC-001: Export bytes bind the approved payroll/account/currency cohort and protected payee projection | D1 | `BP-PAYROLL-BANK-EXPORT-001` | `BP-PAYROLL-BANK-EXPORT-AC-001` | `SPEC-CASE requirement-trace` |
| BP-PAYROLL-COHORT-AC-001: Freeze a pay period then change compensation/time/leave/payee scope | D1 | `BP-PAYROLL-COHORT-001` | `BP-PAYROLL-COHORT-AC-001` | `SPEC-CASE requirement-trace` |
| BP-PAYROLL-CORRECTION-AC-001: Replay a partial export with late return and a retroactive rule | D1 | `BP-PAYROLL-CORRECTION-001` | `BP-PAYROLL-CORRECTION-AC-001` | `SPEC-CASE requirement-trace` |
| BP-PAYROLL-DOCUMENT-AC-001: Only approved snapshot can produce a scoped content-addressed payslip/bank export | D1 | `BP-PAYROLL-DOCUMENT-001` | `BP-PAYROLL-DOCUMENT-AC-001` | `SPEC-CASE requirement-trace` |
| BP-PAYROLL-EXACT-LINE-AC-001: Calculate earnings, employer contributions, deductions, tax and net as currency-bearing decimal | D1 | `BP-PAYROLL-EXACT-LINE-001` | `BP-PAYROLL-EXACT-LINE-AC-001` | `SPEC-CASE requirement-trace` |
| BP-PAYROLL-INPUT-VALIDATION-AC-001: For each field and line, apply its declared sign, currency and conversion policy | D1 | `BP-PAYROLL-INPUT-VALIDATION-001` | `BP-PAYROLL-INPUT-VALIDATION-AC-001` | `SPEC-CASE requirement-trace` |
| BP-PAYROLL-PAYMENT-INITIATE-AC-001: An export cannot implicitly activate a provider | D1 | `BP-PAYROLL-PAYMENT-INITIATE-001` | `BP-PAYROLL-PAYMENT-INITIATE-AC-001` | `SPEC-CASE requirement-trace` |
| BP-PAYROLL-PAYMENT-RECONCILE-AC-001: Provider timeout and late status never authorize blind repayment | D1 | `BP-PAYROLL-PAYMENT-RECONCILE-001` | `BP-PAYROLL-PAYMENT-RECONCILE-AC-001` | `SPEC-CASE requirement-trace` |
| BP-PAYROLL-PAYMENT-RETURN-AC-001: A returned instruction does not erase original initiation/settlement history or silently charge | D1 | `BP-PAYROLL-PAYMENT-RETURN-001` | `BP-PAYROLL-PAYMENT-RETURN-AC-001` | `SPEC-CASE requirement-trace` |
| BP-PAYROLL-PAYMENT-SETTLE-AC-001: Batch acceptance cannot mark every employee paid | D1 | `BP-PAYROLL-PAYMENT-SETTLE-001` | `BP-PAYROLL-PAYMENT-SETTLE-AC-001` | `SPEC-CASE requirement-trace` |
| BP-PAYROLL-PAYSLIP-ISSUE-AC-001: Payroll approval does not expose a payslip to an unrelated employee | D1 | `BP-PAYROLL-PAYSLIP-ISSUE-001` | `BP-PAYROLL-PAYSLIP-ISSUE-AC-001` | `SPEC-CASE requirement-trace` |
| BP-PAYROLL-POLICY-AC-001: Attempt pay calculation with missing/expired employer-country | D1 | `BP-PAYROLL-POLICY-001` | `BP-PAYROLL-POLICY-AC-001` | `SPEC-CASE requirement-trace` |
| BP-PAYROLL-PRIVACY-AC-001: Probe payslip, bank/tax export and small-cohort aggregates from another purpose/tenant | D1 | `BP-PAYROLL-PRIVACY-001` | `BP-PAYROLL-PRIVACY-AC-001` | `SPEC-CASE requirement-trace` |
| BP-PAYROLL-PROVIDER-ACCEPT-AC-001: A file upload response, unsigned callback or wrong environment cannot mark acceptance | D1 | `BP-PAYROLL-PROVIDER-ACCEPT-001` | `BP-PAYROLL-PROVIDER-ACCEPT-AC-001` | `SPEC-CASE requirement-trace` |
| BP-PAYROLL-EXACT-LINE-AC-002: The authorized calculation actor obtains one content-addressed result binding the exact frozen | D1 | `BP-PAYROLL-EXACT-LINE-001` | `BP-PAYROLL-EXACT-LINE-AC-002` | `SPEC-CASE requirement-trace` |
| BP-PAYROLL-APPROVAL-AC-001: Preparer attempts forbidden self-approval or source changes after review | D2 | `BP-PAYROLL-APPROVAL-001` | `BP-PAYROLL-APPROVAL-AC-001` | `JEST-CASE backend/src/common/graph-payroll-policy-helper.spec.ts::policy: BP-PAYROLL-APPROVAL-AC-001: Preparer attempts forbidden self-approval or source changes after review` |
| BP-PAYROLL-BANK-EXPORT-AC-001: Export bytes bind the approved payroll/account/currency cohort and protected payee projection | D2 | `BP-PAYROLL-BANK-EXPORT-001` | `BP-PAYROLL-BANK-EXPORT-AC-001` | `JEST-CASE backend/src/common/graph-payroll-policy-helper.spec.ts::policy: BP-PAYROLL-BANK-EXPORT-AC-001: Export bytes bind the approved payroll/account/currency cohort and protected payee projection` |
| BP-PAYROLL-COHORT-AC-001: Freeze a pay period then change compensation/time/leave/payee scope | D2 | `BP-PAYROLL-COHORT-001` | `BP-PAYROLL-COHORT-AC-001` | `JEST-CASE backend/src/common/graph-payroll-policy-helper.spec.ts::policy: BP-PAYROLL-COHORT-AC-001: Freeze a pay period then change compensation/time/leave/payee scope` |
| BP-PAYROLL-CORRECTION-AC-001: Replay a partial export with late return and a retroactive rule | D2 | `BP-PAYROLL-CORRECTION-001` | `BP-PAYROLL-CORRECTION-AC-001` | `JEST-CASE backend/src/common/graph-payroll-policy-helper.spec.ts::policy: BP-PAYROLL-CORRECTION-AC-001: Replay a partial export with late return and a retroactive rule` |
| BP-PAYROLL-DOCUMENT-AC-001: Only approved snapshot can produce a scoped content-addressed payslip/bank export | D2 | `BP-PAYROLL-DOCUMENT-001` | `BP-PAYROLL-DOCUMENT-AC-001` | `JEST-CASE backend/src/common/graph-payroll-policy-helper.spec.ts::policy: BP-PAYROLL-DOCUMENT-AC-001: Only approved snapshot can produce a scoped content-addressed payslip/bank export` |
| BP-PAYROLL-EXACT-LINE-AC-001: Calculate earnings, employer contributions, deductions, tax and net as currency-bearing decimal | D2 | `BP-PAYROLL-EXACT-LINE-001` | `BP-PAYROLL-EXACT-LINE-AC-001` | `JEST-CASE backend/src/common/graph-payroll-policy-helper.spec.ts::policy: BP-PAYROLL-EXACT-LINE-AC-001: Calculate earnings, employer contributions, deductions, tax and net as currency-bearing decimal` |
| BP-PAYROLL-INPUT-VALIDATION-AC-001: For each field and line, apply its declared sign, currency and conversion policy | D2 | `BP-PAYROLL-INPUT-VALIDATION-001` | `BP-PAYROLL-INPUT-VALIDATION-AC-001` | `JEST-CASE backend/src/common/graph-payroll-policy-helper.spec.ts::policy: BP-PAYROLL-INPUT-VALIDATION-AC-001: For each field and line, apply its declared sign, currency and conversion policy` |
| BP-PAYROLL-PAYMENT-INITIATE-AC-001: An export cannot implicitly activate a provider | D2 | `BP-PAYROLL-PAYMENT-INITIATE-001` | `BP-PAYROLL-PAYMENT-INITIATE-AC-001` | `JEST-CASE backend/src/common/graph-payroll-policy-helper.spec.ts::policy: BP-PAYROLL-PAYMENT-INITIATE-AC-001: An export cannot implicitly activate a provider` |
| BP-PAYROLL-PAYMENT-RECONCILE-AC-001: Provider timeout and late status never authorize blind repayment | D2 | `BP-PAYROLL-PAYMENT-RECONCILE-001` | `BP-PAYROLL-PAYMENT-RECONCILE-AC-001` | `JEST-CASE backend/src/common/graph-payroll-policy-helper.spec.ts::policy: BP-PAYROLL-PAYMENT-RECONCILE-AC-001: Provider timeout and late status never authorize blind repayment` |
| BP-PAYROLL-PAYMENT-RETURN-AC-001: A returned instruction does not erase original initiation/settlement history or silently charge | D2 | `BP-PAYROLL-PAYMENT-RETURN-001` | `BP-PAYROLL-PAYMENT-RETURN-AC-001` | `JEST-CASE backend/src/common/graph-payroll-policy-helper.spec.ts::policy: BP-PAYROLL-PAYMENT-RETURN-AC-001: A returned instruction does not erase original initiation/settlement history or silently charge` |
| BP-PAYROLL-PAYMENT-SETTLE-AC-001: Batch acceptance cannot mark every employee paid | D2 | `BP-PAYROLL-PAYMENT-SETTLE-001` | `BP-PAYROLL-PAYMENT-SETTLE-AC-001` | `JEST-CASE backend/src/common/graph-payroll-policy-helper.spec.ts::policy: BP-PAYROLL-PAYMENT-SETTLE-AC-001: Batch acceptance cannot mark every employee paid` |
| BP-PAYROLL-PAYSLIP-ISSUE-AC-001: Payroll approval does not expose a payslip to an unrelated employee | D2 | `BP-PAYROLL-PAYSLIP-ISSUE-001` | `BP-PAYROLL-PAYSLIP-ISSUE-AC-001` | `JEST-CASE backend/src/common/graph-payroll-policy-helper.spec.ts::policy: BP-PAYROLL-PAYSLIP-ISSUE-AC-001: Payroll approval does not expose a payslip to an unrelated employee` |
| BP-PAYROLL-POLICY-AC-001: Attempt pay calculation with missing/expired employer-country | D2 | `BP-PAYROLL-POLICY-001` | `BP-PAYROLL-POLICY-AC-001` | `JEST-CASE backend/src/common/graph-payroll-policy-helper.spec.ts::policy: BP-PAYROLL-POLICY-AC-001: Attempt pay calculation with missing/expired employer-country` |
| BP-PAYROLL-PRIVACY-AC-001: Probe payslip, bank/tax export and small-cohort aggregates from another purpose/tenant | D2 | `BP-PAYROLL-PRIVACY-001` | `BP-PAYROLL-PRIVACY-AC-001` | `JEST-CASE backend/src/common/graph-payroll-policy-helper.spec.ts::policy: BP-PAYROLL-PRIVACY-AC-001: Probe payslip, bank/tax export and small-cohort aggregates from another purpose/tenant` |
| BP-PAYROLL-PROVIDER-ACCEPT-AC-001: A file upload response, unsigned callback or wrong environment cannot mark acceptance | D2 | `BP-PAYROLL-PROVIDER-ACCEPT-001` | `BP-PAYROLL-PROVIDER-ACCEPT-AC-001` | `JEST-CASE backend/src/common/graph-payroll-policy-helper.spec.ts::policy: BP-PAYROLL-PROVIDER-ACCEPT-AC-001: A file upload response, unsigned callback or wrong environment cannot mark acceptance` |
| BP-PAYROLL-EXACT-LINE-AC-002: The authorized calculation actor obtains one content-addressed result binding the exact frozen | D2 | `BP-PAYROLL-EXACT-LINE-001` | `BP-PAYROLL-EXACT-LINE-AC-002` | `JEST-CASE backend/src/common/graph-payroll-policy-helper.spec.ts::policy: BP-PAYROLL-EXACT-LINE-AC-002: The authorized calculation actor obtains one content-addressed result binding the exact frozen` |
| BP-PAYROLL-APPROVAL-AC-001: Preparer attempts forbidden self-approval or source changes after review | D3 | `BP-PAYROLL-APPROVAL-001` | `BP-PAYROLL-APPROVAL-AC-001` | `JEST-CASE backend/src/staff/payroll/payroll-approval.spec.ts::primitive: BP-PAYROLL-APPROVAL-AC-001: Preparer attempts forbidden self-approval or source changes after review` |
| BP-PAYROLL-BANK-EXPORT-AC-001: Export bytes bind the approved payroll/account/currency cohort and protected payee projection | D3 | `BP-PAYROLL-BANK-EXPORT-001` | `BP-PAYROLL-BANK-EXPORT-AC-001` | `JEST-CASE backend/src/staff/payroll/payroll-documents.spec.ts::primitive: BP-PAYROLL-BANK-EXPORT-AC-001: Export bytes bind the approved payroll/account/currency cohort and protected payee projection` |
| BP-PAYROLL-COHORT-AC-001: Freeze a pay period then change compensation/time/leave/payee scope | D3 | `BP-PAYROLL-COHORT-001` | `BP-PAYROLL-COHORT-AC-001` | `JEST-CASE backend/src/staff/payroll/payroll-cohort.spec.ts::primitive: BP-PAYROLL-COHORT-AC-001: Freeze a pay period then change compensation/time/leave/payee scope` |
| BP-PAYROLL-CORRECTION-AC-001: Replay a partial export with late return and a retroactive rule | D3 | `BP-PAYROLL-CORRECTION-001` | `BP-PAYROLL-CORRECTION-AC-001` | `JEST-CASE backend/src/staff/payroll/payroll-correction.spec.ts::primitive: BP-PAYROLL-CORRECTION-AC-001: Replay a partial export with late return and a retroactive rule` |
| BP-PAYROLL-DOCUMENT-AC-001: Only approved snapshot can produce a scoped content-addressed payslip/bank export | D3 | `BP-PAYROLL-DOCUMENT-001` | `BP-PAYROLL-DOCUMENT-AC-001` | `JEST-CASE backend/src/staff/payroll/payroll-documents.spec.ts::primitive: BP-PAYROLL-DOCUMENT-AC-001: Only approved snapshot can produce a scoped content-addressed payslip/bank export` |
| BP-PAYROLL-EXACT-LINE-AC-001: Calculate earnings, employer contributions, deductions, tax and net as currency-bearing decimal | D3 | `BP-PAYROLL-EXACT-LINE-001` | `BP-PAYROLL-EXACT-LINE-AC-001` | `JEST-CASE backend/src/staff/payroll/payroll-calculation.spec.ts::primitive: BP-PAYROLL-EXACT-LINE-AC-001: Calculate earnings, employer contributions, deductions, tax and net as currency-bearing decimal` |
| BP-PAYROLL-INPUT-VALIDATION-AC-001: For each field and line, apply its declared sign, currency and conversion policy | D3 | `BP-PAYROLL-INPUT-VALIDATION-001` | `BP-PAYROLL-INPUT-VALIDATION-AC-001` | `JEST-CASE backend/src/staff/payroll/payroll-policy-input.spec.ts::primitive: BP-PAYROLL-INPUT-VALIDATION-AC-001: For each field and line, apply its declared sign, currency and conversion policy` |
| BP-PAYROLL-PAYMENT-INITIATE-AC-001: An export cannot implicitly activate a provider | D3 | `BP-PAYROLL-PAYMENT-INITIATE-001` | `BP-PAYROLL-PAYMENT-INITIATE-AC-001` | `JEST-CASE backend/src/staff/payroll/payroll-payment.spec.ts::primitive: BP-PAYROLL-PAYMENT-INITIATE-AC-001: An export cannot implicitly activate a provider` |
| BP-PAYROLL-PAYMENT-RECONCILE-AC-001: Provider timeout and late status never authorize blind repayment | D3 | `BP-PAYROLL-PAYMENT-RECONCILE-001` | `BP-PAYROLL-PAYMENT-RECONCILE-AC-001` | `JEST-CASE backend/src/staff/staff-offboarding.helper.spec.ts::primitive: BP-PAYROLL-PAYMENT-RECONCILE-AC-001: Provider timeout and late status never authorize blind repayment` |
| BP-PAYROLL-PAYMENT-RETURN-AC-001: A returned instruction does not erase original initiation/settlement history or silently charge | D3 | `BP-PAYROLL-PAYMENT-RETURN-001` | `BP-PAYROLL-PAYMENT-RETURN-AC-001` | `JEST-CASE backend/src/staff/payroll/payroll-payment.spec.ts::primitive: BP-PAYROLL-PAYMENT-RETURN-AC-001: A returned instruction does not erase original initiation/settlement history or silently charge` |
| BP-PAYROLL-PAYMENT-SETTLE-AC-001: Batch acceptance cannot mark every employee paid | D3 | `BP-PAYROLL-PAYMENT-SETTLE-001` | `BP-PAYROLL-PAYMENT-SETTLE-AC-001` | `JEST-CASE backend/src/staff/payroll/payroll-payment.spec.ts::primitive: BP-PAYROLL-PAYMENT-SETTLE-AC-001: Batch acceptance cannot mark every employee paid` |
| BP-PAYROLL-PAYSLIP-ISSUE-AC-001: Payroll approval does not expose a payslip to an unrelated employee | D3 | `BP-PAYROLL-PAYSLIP-ISSUE-001` | `BP-PAYROLL-PAYSLIP-ISSUE-AC-001` | `JEST-CASE backend/src/staff/payroll/payroll-documents.spec.ts::primitive: BP-PAYROLL-PAYSLIP-ISSUE-AC-001: Payroll approval does not expose a payslip to an unrelated employee` |
| BP-PAYROLL-POLICY-AC-001: Attempt pay calculation with missing/expired employer-country | D3 | `BP-PAYROLL-POLICY-001` | `BP-PAYROLL-POLICY-AC-001` | `JEST-CASE backend/src/staff/payroll/payroll-policy-input.spec.ts::primitive: BP-PAYROLL-POLICY-AC-001: Attempt pay calculation with missing/expired employer-country` |
| BP-PAYROLL-PRIVACY-AC-001: Probe payslip, bank/tax export and small-cohort aggregates from another purpose/tenant | D3 | `BP-PAYROLL-PRIVACY-001` | `BP-PAYROLL-PRIVACY-AC-001` | `JEST-CASE backend/src/staff/payroll/payroll-privacy.spec.ts::primitive: BP-PAYROLL-PRIVACY-AC-001: Probe payslip, bank/tax export and small-cohort aggregates from another purpose/tenant` |
| BP-PAYROLL-PROVIDER-ACCEPT-AC-001: A file upload response, unsigned callback or wrong environment cannot mark acceptance | D3 | `BP-PAYROLL-PROVIDER-ACCEPT-001` | `BP-PAYROLL-PROVIDER-ACCEPT-AC-001` | `JEST-CASE backend/src/staff/payroll/payroll-payment.spec.ts::primitive: BP-PAYROLL-PROVIDER-ACCEPT-AC-001: A file upload response, unsigned callback or wrong environment cannot mark acceptance` |
| BP-PAYROLL-EXACT-LINE-AC-002: The authorized calculation actor obtains one content-addressed result binding the exact frozen | D3 | `BP-PAYROLL-EXACT-LINE-001` | `BP-PAYROLL-EXACT-LINE-AC-002` | `JEST-CASE backend/src/staff/payroll/payroll-calculation.spec.ts::primitive: BP-PAYROLL-EXACT-LINE-AC-002: The authorized calculation actor obtains one content-addressed result binding the exact frozen` |
| BP-PAYROLL-APPROVAL-AC-001: Preparer attempts forbidden self-approval or source changes after review | D4 | `BP-PAYROLL-APPROVAL-001` | `BP-PAYROLL-APPROVAL-AC-001` | `VITEST-CASE apps/portal/src/tests/pages/staff/payroll/PayrollApproval.test.tsx::journey: BP-PAYROLL-APPROVAL-AC-001: Preparer attempts forbidden self-approval or source changes after review` |
| BP-PAYROLL-BANK-EXPORT-AC-001: Export bytes bind the approved payroll/account/currency cohort and protected payee projection | D4 | `BP-PAYROLL-BANK-EXPORT-001` | `BP-PAYROLL-BANK-EXPORT-AC-001` | `VITEST-CASE apps/portal/src/tests/pages/staff/payroll/PayrollDocuments.test.tsx::journey: BP-PAYROLL-BANK-EXPORT-AC-001: Export bytes bind the approved payroll/account/currency cohort and protected payee projection` |
| BP-PAYROLL-COHORT-AC-001: Freeze a pay period then change compensation/time/leave/payee scope | D4 | `BP-PAYROLL-COHORT-001` | `BP-PAYROLL-COHORT-AC-001` | `VITEST-CASE apps/portal/src/tests/pages/staff/payroll/PayrollRunCohort.test.tsx::journey: BP-PAYROLL-COHORT-AC-001: Freeze a pay period then change compensation/time/leave/payee scope` |
| BP-PAYROLL-CORRECTION-AC-001: Replay a partial export with late return and a retroactive rule | D4 | `BP-PAYROLL-CORRECTION-001` | `BP-PAYROLL-CORRECTION-AC-001` | `JEST-CASE backend/src/staff/payroll/payroll-payment.journey.spec.ts::journey: BP-PAYROLL-CORRECTION-AC-001: Replay a partial export with late return and a retroactive rule` |
| BP-PAYROLL-DOCUMENT-AC-001: Only approved snapshot can produce a scoped content-addressed payslip/bank export | D4 | `BP-PAYROLL-DOCUMENT-001` | `BP-PAYROLL-DOCUMENT-AC-001` | `VITEST-CASE apps/portal/src/tests/pages/staff/payroll/PayrollDocuments.test.tsx::journey: BP-PAYROLL-DOCUMENT-AC-001: Only approved snapshot can produce a scoped content-addressed payslip/bank export` |
| BP-PAYROLL-EXACT-LINE-AC-001: Calculate earnings, employer contributions, deductions, tax and net as currency-bearing decimal | D4 | `BP-PAYROLL-EXACT-LINE-001` | `BP-PAYROLL-EXACT-LINE-AC-001` | `VITEST-CASE apps/portal/src/tests/pages/staff/payroll/PayrollCalculationReview.test.tsx::journey: BP-PAYROLL-EXACT-LINE-AC-001: Calculate earnings, employer contributions, deductions, tax and net as currency-bearing decimal` |
| BP-PAYROLL-INPUT-VALIDATION-AC-001: For each field and line, apply its declared sign, currency and conversion policy | D4 | `BP-PAYROLL-INPUT-VALIDATION-001` | `BP-PAYROLL-INPUT-VALIDATION-AC-001` | `VITEST-CASE apps/portal/src/tests/pages/staff/payroll/PayrollInputs.test.tsx::journey: BP-PAYROLL-INPUT-VALIDATION-AC-001: For each field and line, apply its declared sign, currency and conversion policy` |
| BP-PAYROLL-PAYMENT-INITIATE-AC-001: An export cannot implicitly activate a provider | D4 | `BP-PAYROLL-PAYMENT-INITIATE-001` | `BP-PAYROLL-PAYMENT-INITIATE-AC-001` | `JEST-CASE backend/src/staff/payroll/payroll-payment.journey.spec.ts::journey: BP-PAYROLL-PAYMENT-INITIATE-AC-001: An export cannot implicitly activate a provider` |
| BP-PAYROLL-PAYMENT-RECONCILE-AC-001: Provider timeout and late status never authorize blind repayment | D4 | `BP-PAYROLL-PAYMENT-RECONCILE-001` | `BP-PAYROLL-PAYMENT-RECONCILE-AC-001` | `JEST-CASE backend/src/staff/payroll/payroll-payment.journey.spec.ts::journey: BP-PAYROLL-PAYMENT-RECONCILE-AC-001: Provider timeout and late status never authorize blind repayment` |
| BP-PAYROLL-PAYMENT-RETURN-AC-001: A returned instruction does not erase original initiation/settlement history or silently charge | D4 | `BP-PAYROLL-PAYMENT-RETURN-001` | `BP-PAYROLL-PAYMENT-RETURN-AC-001` | `JEST-CASE backend/src/staff/payroll/payroll-payment.journey.spec.ts::journey: BP-PAYROLL-PAYMENT-RETURN-AC-001: A returned instruction does not erase original initiation/settlement history or silently charge` |
| BP-PAYROLL-PAYMENT-SETTLE-AC-001: Batch acceptance cannot mark every employee paid | D4 | `BP-PAYROLL-PAYMENT-SETTLE-001` | `BP-PAYROLL-PAYMENT-SETTLE-AC-001` | `JEST-CASE backend/src/staff/payroll/payroll-payment.journey.spec.ts::journey: BP-PAYROLL-PAYMENT-SETTLE-AC-001: Batch acceptance cannot mark every employee paid` |
| BP-PAYROLL-PAYSLIP-ISSUE-AC-001: Payroll approval does not expose a payslip to an unrelated employee | D4 | `BP-PAYROLL-PAYSLIP-ISSUE-001` | `BP-PAYROLL-PAYSLIP-ISSUE-AC-001` | `VITEST-CASE apps/portal/src/tests/pages/staff/payroll/PayrollDocuments.test.tsx::journey: BP-PAYROLL-PAYSLIP-ISSUE-AC-001: Payroll approval does not expose a payslip to an unrelated employee` |
| BP-PAYROLL-POLICY-AC-001: Attempt pay calculation with missing/expired employer-country | D4 | `BP-PAYROLL-POLICY-001` | `BP-PAYROLL-POLICY-AC-001` | `VITEST-CASE apps/portal/src/tests/pages/staff/payroll/PayrollInputs.test.tsx::journey: BP-PAYROLL-POLICY-AC-001: Attempt pay calculation with missing/expired employer-country` |
| BP-PAYROLL-PRIVACY-AC-001: Probe payslip, bank/tax export and small-cohort aggregates from another purpose/tenant | D4 | `BP-PAYROLL-PRIVACY-001` | `BP-PAYROLL-PRIVACY-AC-001` | `VITEST-CASE apps/portal/src/tests/pages/staff/payroll/PayrollPrivacy.test.tsx::journey: BP-PAYROLL-PRIVACY-AC-001: Probe payslip, bank/tax export and small-cohort aggregates from another purpose/tenant` |
| BP-PAYROLL-PROVIDER-ACCEPT-AC-001: A file upload response, unsigned callback or wrong environment cannot mark acceptance | D4 | `BP-PAYROLL-PROVIDER-ACCEPT-001` | `BP-PAYROLL-PROVIDER-ACCEPT-AC-001` | `JEST-CASE backend/src/staff/payroll/payroll-payment.journey.spec.ts::journey: BP-PAYROLL-PROVIDER-ACCEPT-AC-001: A file upload response, unsigned callback or wrong environment cannot mark acceptance` |
| BP-PAYROLL-EXACT-LINE-AC-002: The authorized calculation actor obtains one content-addressed result binding the exact frozen | D4 | `BP-PAYROLL-EXACT-LINE-001` | `BP-PAYROLL-EXACT-LINE-AC-002` | `VITEST-CASE apps/portal/src/tests/pages/staff/payroll/PayrollCalculationReview.test.tsx::journey: BP-PAYROLL-EXACT-LINE-AC-002: The authorized calculation actor obtains one content-addressed result binding the exact frozen` |
| BP-PAYROLL-APPROVAL-AC-001: Preparer attempts forbidden self-approval or source changes after review | D5 | `BP-PAYROLL-APPROVAL-001` | `BP-PAYROLL-APPROVAL-AC-001` | `JEST-CASE backend/src/common/graph-payroll-acceptance.spec.ts::acceptance: BP-PAYROLL-APPROVAL-AC-001: Preparer attempts forbidden self-approval or source changes after review` |
| BP-PAYROLL-BANK-EXPORT-AC-001: Export bytes bind the approved payroll/account/currency cohort and protected payee projection | D5 | `BP-PAYROLL-BANK-EXPORT-001` | `BP-PAYROLL-BANK-EXPORT-AC-001` | `JEST-CASE backend/src/common/graph-payroll-acceptance.spec.ts::acceptance: BP-PAYROLL-BANK-EXPORT-AC-001: Export bytes bind the approved payroll/account/currency cohort and protected payee projection` |
| BP-PAYROLL-COHORT-AC-001: Freeze a pay period then change compensation/time/leave/payee scope | D5 | `BP-PAYROLL-COHORT-001` | `BP-PAYROLL-COHORT-AC-001` | `JEST-CASE backend/src/common/graph-payroll-acceptance.spec.ts::acceptance: BP-PAYROLL-COHORT-AC-001: Freeze a pay period then change compensation/time/leave/payee scope` |
| BP-PAYROLL-CORRECTION-AC-001: Replay a partial export with late return and a retroactive rule | D5 | `BP-PAYROLL-CORRECTION-001` | `BP-PAYROLL-CORRECTION-AC-001` | `JEST-CASE backend/src/common/graph-payroll-acceptance.spec.ts::acceptance: BP-PAYROLL-CORRECTION-AC-001: Replay a partial export with late return and a retroactive rule` |
| BP-PAYROLL-DOCUMENT-AC-001: Only approved snapshot can produce a scoped content-addressed payslip/bank export | D5 | `BP-PAYROLL-DOCUMENT-001` | `BP-PAYROLL-DOCUMENT-AC-001` | `JEST-CASE backend/src/common/graph-payroll-acceptance.spec.ts::acceptance: BP-PAYROLL-DOCUMENT-AC-001: Only approved snapshot can produce a scoped content-addressed payslip/bank export` |
| BP-PAYROLL-EXACT-LINE-AC-001: Calculate earnings, employer contributions, deductions, tax and net as currency-bearing decimal | D5 | `BP-PAYROLL-EXACT-LINE-001` | `BP-PAYROLL-EXACT-LINE-AC-001` | `JEST-CASE backend/src/common/graph-payroll-acceptance.spec.ts::acceptance: BP-PAYROLL-EXACT-LINE-AC-001: Calculate earnings, employer contributions, deductions, tax and net as currency-bearing decimal` |
| BP-PAYROLL-INPUT-VALIDATION-AC-001: For each field and line, apply its declared sign, currency and conversion policy | D5 | `BP-PAYROLL-INPUT-VALIDATION-001` | `BP-PAYROLL-INPUT-VALIDATION-AC-001` | `JEST-CASE backend/src/common/graph-payroll-acceptance.spec.ts::acceptance: BP-PAYROLL-INPUT-VALIDATION-AC-001: For each field and line, apply its declared sign, currency and conversion policy` |
| BP-PAYROLL-PAYMENT-INITIATE-AC-001: An export cannot implicitly activate a provider | D5 | `BP-PAYROLL-PAYMENT-INITIATE-001` | `BP-PAYROLL-PAYMENT-INITIATE-AC-001` | `JEST-CASE backend/src/common/graph-payroll-acceptance.spec.ts::acceptance: BP-PAYROLL-PAYMENT-INITIATE-AC-001: An export cannot implicitly activate a provider` |
| BP-PAYROLL-PAYMENT-RECONCILE-AC-001: Provider timeout and late status never authorize blind repayment | D5 | `BP-PAYROLL-PAYMENT-RECONCILE-001` | `BP-PAYROLL-PAYMENT-RECONCILE-AC-001` | `JEST-CASE backend/src/common/graph-payroll-acceptance.spec.ts::acceptance: BP-PAYROLL-PAYMENT-RECONCILE-AC-001: Provider timeout and late status never authorize blind repayment` |
| BP-PAYROLL-PAYMENT-RETURN-AC-001: A returned instruction does not erase original initiation/settlement history or silently charge | D5 | `BP-PAYROLL-PAYMENT-RETURN-001` | `BP-PAYROLL-PAYMENT-RETURN-AC-001` | `JEST-CASE backend/src/common/graph-payroll-acceptance.spec.ts::acceptance: BP-PAYROLL-PAYMENT-RETURN-AC-001: A returned instruction does not erase original initiation/settlement history or silently charge` |
| BP-PAYROLL-PAYMENT-SETTLE-AC-001: Batch acceptance cannot mark every employee paid | D5 | `BP-PAYROLL-PAYMENT-SETTLE-001` | `BP-PAYROLL-PAYMENT-SETTLE-AC-001` | `JEST-CASE backend/src/common/graph-payroll-acceptance.spec.ts::acceptance: BP-PAYROLL-PAYMENT-SETTLE-AC-001: Batch acceptance cannot mark every employee paid` |
| BP-PAYROLL-PAYSLIP-ISSUE-AC-001: Payroll approval does not expose a payslip to an unrelated employee | D5 | `BP-PAYROLL-PAYSLIP-ISSUE-001` | `BP-PAYROLL-PAYSLIP-ISSUE-AC-001` | `JEST-CASE backend/src/common/graph-payroll-acceptance.spec.ts::acceptance: BP-PAYROLL-PAYSLIP-ISSUE-AC-001: Payroll approval does not expose a payslip to an unrelated employee` |
| BP-PAYROLL-POLICY-AC-001: Attempt pay calculation with missing/expired employer-country | D5 | `BP-PAYROLL-POLICY-001` | `BP-PAYROLL-POLICY-AC-001` | `JEST-CASE backend/src/common/graph-payroll-acceptance.spec.ts::acceptance: BP-PAYROLL-POLICY-AC-001: Attempt pay calculation with missing/expired employer-country` |
| BP-PAYROLL-PRIVACY-AC-001: Probe payslip, bank/tax export and small-cohort aggregates from another purpose/tenant | D5 | `BP-PAYROLL-PRIVACY-001` | `BP-PAYROLL-PRIVACY-AC-001` | `JEST-CASE backend/src/common/graph-payroll-acceptance.spec.ts::acceptance: BP-PAYROLL-PRIVACY-AC-001: Probe payslip, bank/tax export and small-cohort aggregates from another purpose/tenant` |
| BP-PAYROLL-PROVIDER-ACCEPT-AC-001: A file upload response, unsigned callback or wrong environment cannot mark acceptance | D5 | `BP-PAYROLL-PROVIDER-ACCEPT-001` | `BP-PAYROLL-PROVIDER-ACCEPT-AC-001` | `JEST-CASE backend/src/common/graph-payroll-acceptance.spec.ts::acceptance: BP-PAYROLL-PROVIDER-ACCEPT-AC-001: A file upload response, unsigned callback or wrong environment cannot mark acceptance` |
| BP-PAYROLL-EXACT-LINE-AC-002: The authorized calculation actor obtains one content-addressed result binding the exact frozen | D5 | `BP-PAYROLL-EXACT-LINE-001` | `BP-PAYROLL-EXACT-LINE-AC-002` | `JEST-CASE backend/src/common/graph-payroll-acceptance.spec.ts::acceptance: BP-PAYROLL-EXACT-LINE-AC-002: The authorized calculation actor obtains one content-addressed result binding the exact frozen` |

---

## Agent implementation request

Copy when asking an agent to implement this feature (`@` this file and its anchors file):

```text
Implement Feature 29 from @features/feature-29-payroll.md on branch `feature/29-payroll`.

Use @features/anchors/BPA-PAYROLL.json as the executable contract: every row is a test in the named file with the quoted case name; files outside a task's declared write paths are in `new_paths` and must be created (payroll module under backend/src/staff/payroll/, portal tests under apps/portal/src/tests/pages/staff/payroll/).
Order: policy-input helper (D2, non-activating) -> exact-money calculation, cohort snapshot, approval, document and payment-fact primitives (D3) -> portal run workspace and payment board (D4) -> acceptance (D5).
Rules: tenant AND employer-school predicates on every query; exact decimals as strings with ISO currency; no tax/pay constants; no float; no implicit conversion; export never marks paid; provider facts only from authenticated evidence; audit atomic with transitions; no payroll values in logs/analytics.
Regenerate OpenAPI and clients only through the pinned scripts; canonical backend verification `run` then `check`; god-file caps apply.
Do not implement behavior not in this spec.
```

### Declared implementation files

These exact paths are this feature's `implementation_paths` in `features/anchors/BPA-PAYROLL.json`. The catalogue rebind adds them, with the test files under `new_paths`, to the named task's write paths (graph write scopes are exact files, so a file not listed here or in `new_paths` cannot be written). New logic goes in the named helper files so services stay within 200 lines, controllers 150 and portal files 300. If the implementation needs a file that is not listed, stop and request a catalogue rebind; do not write outside the declared paths.

- `PRODUCT-D3-BPA-PAYROLL`: `backend/src/staff/payroll/payroll-approval.helper.ts`, `backend/src/staff/payroll/payroll-calculation.helper.ts`, `backend/src/staff/payroll/payroll-cohort.helper.ts`, `backend/src/staff/payroll/payroll-correction.helper.ts`, `backend/src/staff/payroll/payroll-documents.helper.ts`, `backend/src/staff/payroll/payroll-payment.helper.ts`, `backend/src/staff/payroll/payroll-policy-input.helper.ts`, `backend/src/staff/payroll/payroll-privacy.helper.ts`, `backend/src/staff/payroll/payroll.module.ts`, `backend/src/staff/payroll/payroll.controller.ts`, `backend/src/staff/payroll/payroll.service.ts`, `backend/src/staff/payroll/dto/payroll.dto.ts`
- `PRODUCT-D4-BPA-PAYROLL`: `apps/portal/src/pages/staff/payroll/PayrollApproval.tsx`, `apps/portal/src/pages/staff/payroll/PayrollCalculationReview.tsx`, `apps/portal/src/pages/staff/payroll/PayrollDocuments.tsx`, `apps/portal/src/pages/staff/payroll/PayrollInputs.tsx`, `apps/portal/src/pages/staff/payroll/PayrollPrivacy.tsx`, `apps/portal/src/pages/staff/payroll/PayrollRunCohort.tsx`, `apps/portal/src/routes/shared.routes.tsx`

---

## Definition of Done

- [ ] every anchor in `features/anchors/BPA-PAYROLL.json` implemented and passing in its canonical check (D2 helper spec, D3 primitives, D4 journeys, D5 acceptance); no anchor weakened to pass
- [ ] migrations applied and reversible; OpenAPI + generated TypeScript and Dart clients regenerated through the pinned scripts and the whole diff reviewed
- [ ] isolation / authorization negative tests pass (two tenants, two sibling leaves, separately constructed authorized and forbidden actors)
- [ ] UX states + accessibility verified; docs and living reference updated
- [ ] graph product completion recorded; release-profile status updated
- [ ] independent boundary oracle spec (decimal, not float) covers every line kind and a mutation proof flips a rounding rule and fails
- [ ] no payroll value (amount, bank, tax, national id) appears in logs, analytics or error bodies (scrub test over the full journey)
- [ ] legacy `staff.salary/bank_account_number/tax_pin/national_id` are not read by any payroll code path (semgrep rule + test)
- [ ] approval invalidation, self-approval denial, export-never-paid and lost-response-one-intent are each proved with revert/restore

---

## Out of Scope

- Employment terms, compensation versions and offboarding semantics: [BPA-EMPLOYMENT-RELATIONSHIPS](feature-17-employment-relationships.md), [BPA-EMPLOYMENT-PROTECTED-DECISIONS](feature-16-employment-protected-decisions.md).
- Leave and time approval: [BPA-WORK-AND-LEAVE](feature-43-work-and-leave.md).
- Recruitment, offer and hiring conversion: feature 32 [BPA-RECRUITMENT](feature-32-recruitment.md).
- Provider admission, webhook delivery and custody: [BPB-PROVIDER-MONEY-MESSAGES-IDENTITY](feature-75-provider-money-messages-identity.md), [BPB-PROVIDER-WEBHOOK-DELIVERY](feature-76-provider-webhook-delivery.md), [BPB-PROVIDER-CUSTODY](feature-73-provider-custody.md).
- Cohort export machinery and retrieval authorization: [BPB-API-COHORT-EXPORT](feature-52-api-cohort-export.md), [BPA-DURABLE-PROCESS](feature-15-durable-process.md).
- Statutory filings and tax authority submissions (no rule set exists): post-launch per country.
- Fee collection and school finance: [BPA-FINANCE-COLLECTION](feature-19-finance-collection.md), [BPA-FINANCE-ADJUSTMENTS](feature-18-finance-adjustments.md).
- Native payroll screens other than a future read-only "My payslips".

---

## Release Status

| Row | Standing in FIRST_SCHOOL_PORTAL_V1 | Evidence |
|---|---|---|
| All 15 `BP-PAYROLL-*` rows | **Disabled**: not in lists A or B; part of the 614 `FULL_SCOPE_PROPOSAL_UNAPPROVED` rows that stay disabled; no reachable success path (`BP-RELEASE-AC-001`) | Profile section 3 |
| `BP-PAYROLL-001` (Blueprint umbrella) | Disabled until an approved employer-country profile exists | BLUEPRINT.md 8.4 |
| Payment providers | None in V1 | Profile section 8 |
| HR records and bank data | Not collected in V1 | Profile section 5 |

**Waiting on owner decisions:** whether payroll joins any controlled release, employer country and rule authority (after LB-04-FACTS), provider/bank admission (OWNER-PROVIDER-001), legal matrix and retention (LB-08), solo-school separation of duties. **Post-launch:** rule-set activation per country, provider-backed initiation and reconciliation, opening-balance import.

### Register standing of each bound requirement

Generated from `PRODUCT_REQUIREMENT_REGISTER.csv` and `FIRST_SCHOOL_PORTAL_V1.md` (sections 3A, 3B, 3C and the control-prerequisite list); the register disposition `APPROVED_REQUIREMENT` is a preparer's label, not approval.

| Requirement | Kind | Register profile | FIRST_SCHOOL_PORTAL_V1 standing |
|---|---|---|---|
| `BP-PAYROLL-APPROVAL-001` | ATOMIC_REQUIREMENT | FULL_SCOPE_PROPOSAL_UNAPPROVED | Not listed in lists A, B or C: full-scope row, disabled |
| `BP-PAYROLL-BANK-EXPORT-001` | ATOMIC_REQUIREMENT | FULL_SCOPE_PROPOSAL_UNAPPROVED | Not listed in lists A, B or C: full-scope row, disabled |
| `BP-PAYROLL-COHORT-001` | ATOMIC_REQUIREMENT | FULL_SCOPE_PROPOSAL_UNAPPROVED | Not listed in lists A, B or C: full-scope row, disabled |
| `BP-PAYROLL-CORRECTION-001` | ATOMIC_REQUIREMENT | FULL_SCOPE_PROPOSAL_UNAPPROVED | Not listed in lists A, B or C: full-scope row, disabled |
| `BP-PAYROLL-DOCUMENT-001` | CONTROL_PREREQUISITE | FULL_SCOPE_PROPOSAL_UNAPPROVED | Not listed in lists A, B or C: full-scope row, disabled |
| `BP-PAYROLL-EXACT-LINE-001` | ATOMIC_REQUIREMENT | FULL_SCOPE_PROPOSAL_UNAPPROVED | Not listed in lists A, B or C: full-scope row, disabled |
| `BP-PAYROLL-INPUT-VALIDATION-001` | CONTROL_PREREQUISITE | FULL_SCOPE_PROPOSAL_UNAPPROVED | Not listed in lists A, B or C: full-scope row, disabled |
| `BP-PAYROLL-PAYMENT-INITIATE-001` | ATOMIC_REQUIREMENT | FULL_SCOPE_PROPOSAL_UNAPPROVED | Not listed in lists A, B or C: full-scope row, disabled |
| `BP-PAYROLL-PAYMENT-RECONCILE-001` | ATOMIC_REQUIREMENT | FULL_SCOPE_PROPOSAL_UNAPPROVED | Not listed in lists A, B or C: full-scope row, disabled |
| `BP-PAYROLL-PAYMENT-RETURN-001` | ATOMIC_REQUIREMENT | FULL_SCOPE_PROPOSAL_UNAPPROVED | Not listed in lists A, B or C: full-scope row, disabled |
| `BP-PAYROLL-PAYMENT-SETTLE-001` | ATOMIC_REQUIREMENT | FULL_SCOPE_PROPOSAL_UNAPPROVED | Not listed in lists A, B or C: full-scope row, disabled |
| `BP-PAYROLL-PAYSLIP-ISSUE-001` | ATOMIC_REQUIREMENT | FULL_SCOPE_PROPOSAL_UNAPPROVED | Not listed in lists A, B or C: full-scope row, disabled |
| `BP-PAYROLL-POLICY-001` | CONTROL_PREREQUISITE | FULL_SCOPE_PROPOSAL_UNAPPROVED | Not listed in lists A, B or C: full-scope row, disabled |
| `BP-PAYROLL-PRIVACY-001` | CONTROL_PREREQUISITE | FULL_SCOPE_PROPOSAL_UNAPPROVED | Not listed in lists A, B or C: full-scope row, disabled |
| `BP-PAYROLL-PROVIDER-ACCEPT-001` | ATOMIC_REQUIREMENT | FULL_SCOPE_PROPOSAL_UNAPPROVED | Not listed in lists A, B or C: full-scope row, disabled |

**Activation blockers from the register (generated).** 15 of the 15 owned rows carry at least one `PENDING` global cell (table under Requirements); each such row stays unapprovable and unactivatable until its cells are dispositioned (BP-GLOBAL-AC-013). `FIRST_SCHOOL_PORTAL_V1` is a DRAFT, unapproved profile with activation state `NOT_LISTED`, so a list-A row is only "proposed ENABLED (draft, unapproved)" until PROFILE-R1 approval and the ADR-007 signed envelope admit it; nothing in this file is ENABLED today.

---

## Masterpiece Conformance

Guiding question: if this spec is followed strictly, does it produce the PRODUCTION-COMPLETE outcome defined in `docs/architecture/MASTERPIECE_WORKFLOW.md`? This section answers it for this feature without claiming any state the evidence does not yet support.

### 1. Specification integrity

Evidence: the 16 PRODUCT_SPEC acceptance entries across 15 requirements; BLUEPRINT.md 8.4 (`BP-CAND-0233..0240`, ACCEPTED) and 8.1 (`BP-CAND-0219`); SHIPPING_SCOPE_DECISION item 5 (complete HR/payroll families, no universal payroll rule); owner decisions on solo-school separation of duties (OWNER-GRANT-001); the observed repo state (no payroll module; mutable `staff.salary` and bank/tax columns). What the spec deliberately does not claim: any statutory number, filing rule or provider.

**Falsifiers (evidence that would prove this specification wrong):**

- An independent decimal oracle finds a line the calculation gets wrong, or a float appears in the arithmetic path.
- A worked example from a real employer-country rule set cannot be expressed as effective-dated rules with provenance (the rule model is incomplete).
- Any payroll value is found in a log line, analytics event, error body or aggregate.
- An export, callback or timeout can mark a wage paid, or a retry can repeat a payment.
- The first real school cannot satisfy separation of duties and no compensating control is acceptable (the approval model needs a reviewed change).

### 2. Implementation conformance

Chain, kept whole for every one of the 16 acceptance entries: requirement (FR list) -> acceptance criterion (Gherkin scenario) -> decision (owner decisions and ADRs in Related and Blueprint Reconciliation) -> implementation boundary (graph tasks `PRODUCT-D2..D5-BPA-PAYROLL` and the write paths in the anchors file) -> independent evidence (the anchor named in the Test Coverage Map, with a revert/restore mutation proof) -> production signal (Observability & Operations) -> recovery control (Failure Modes & Recovery and Rollout). The two fresh-process exact-repeat zeros required for code convergence are taken against the unchanged, content-addressed anchor set `features/anchors/BPA-PAYROLL.json`; learning may change this contract only before the zero anchor.

Detection: indeterminate-instruction age, callback authentication failures, unresolved amounts after the settlement window, scrub-test failures, approval-invalidated-after-export attempts. Containment: per-operation flags (calculation, documents, provider operations) with reconciliation authority never disabled; profile gate keeps everything off in V1. Reversal: append linked corrections; never edit settled history; restore from backup and re-verify content digests.

### 3. Completion path

| State | What makes it true for this feature |
|---|---|
| IMPLEMENTED | Payroll module (rule sets, cohort snapshot, calculation, approval, documents, payment facts, corrections), portal pages and migrations are merged behind disabled flags. |
| VERIFIED | All 16 acceptance entries x D2-D5 anchors pass with an independent decimal oracle and revert/restore proofs; scrub, isolation and small-cohort probes pass. |
| CODE-CONVERGED | Engineering-graph `next` reports no open node for the feature; no float or legacy staff pay column is read (semgrep ratchet). The INV-VERIFY-053 stopping condition (MASTERPIECE_WORKFLOW.md) at the unchanged commit H; anchor set `features/anchors/BPA-PAYROLL.json`; no weakened or deleted anchor. |
| RELEASE-READY | An approved employer-country rule set with provenance exists, counsel has entered the payroll data class in the legal matrix, a provider/bank operation is admitted (or manual export-only mode is chosen), and the owner has signed the profile receipt that enables payroll. |
| PRODUCTION-COMPLETE | Parallel-run payroll for at least one full pay cycle matches the school's current calculation within the approved tolerance of zero for exact lines; zero unresolved indeterminate payments past the settlement window, zero payroll values in logs and every `PENDING` cell of FR-031 settled during an observation window of at least 28 days and one full pay cycle from activation (the OWNER-OPS-001 convention), with follow-ups owned. |

**Owned follow-ups (nothing here may be FIXED-NOT-LIVE without a named owner action):**

- Owner: decide whether payroll enters any controlled release and which employer country (after LB-04-FACTS).
- Counsel (LB-08): payroll data class, retention and cross-border basis.
- Owner/provider lane: first admitted bank or provider operation, or manual export-only mode.
- Engineering lead: amend graph write paths for the payroll module and pages; schedule freezing of legacy `staff` pay columns with BPA-EMPLOYMENT-RELATIONSHIPS.
- Payroll owner at the school: provide the approved rule set and the second approver (or compensating controls).

**Observation window (cross-spec convention).** For `FIRST_SCHOOL_PORTAL_V1` the controlled-release observation window is 28 days from S3 (the first qualifying teaching day under LB-06-F13, planning 2027-01-11) to S3+28, with paper dual-running and the solo on-call of OWNER-OPS-001-ONCALL; for a row that profile does not enable, PRODUCTION-COMPLETE means the server denial proof stays healthy through that window. A later profile names its own window in its approved profile (planning default 28 days). Platform RPO/RTO follow the OWNER-OPS-001-TARGETS evidence gate (README cross-spec conventions).
