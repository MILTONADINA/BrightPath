# Feature: Finance Adjustments: Manual Settlement, Corrections, Reporting, Aid and Collection Controls

**Feature ID:** 18
**BrightPath feature:** BPA-FINANCE-ADJUSTMENTS
**Branch pattern:** `feature/18-finance-adjustments`
**Status:** Draft
**Created:** 2026-10-09
**Input:** Record cash and bank settlements, append corrections, show reports and exports, and govern aid, approval thresholds, debt actions and payment plans as separate exact-money, append-only, policy-bound states, so that no balance, receipt, report or screen is ever the financial truth and no adjustment exceeds remaining headroom or silently denies education.
**Graph tasks:** PRODUCT-D1-BPA-FINANCE-ADJUSTMENTS (spec) · PRODUCT-D2..D5-BPA-FINANCE-ADJUSTMENTS (implementation)
**Depends on:** Graph `requires` (generated from `docs/product/PRODUCT_DEVELOPMENT_TASKS.json`; a named D3 must be proved first): [feature-08](feature-08-cohort-profiles.md) `PRODUCT-D3-BPA-COHORT-PROFILES` (before this feature's D4/D5); [feature-09](feature-09-communication-moderation.md) `PRODUCT-D3-BPA-COMMUNICATION-MODERATION` (before this feature's D4/D5); [feature-19](feature-19-finance-collection.md) `PRODUCT-D3-BPA-FINANCE-COLLECTION` (before this feature's D4/D5); [feature-26](feature-26-native-session-custody.md) `PRODUCT-D3-BPA-NATIVE-SESSION-CUSTODY` (before this feature's D4/D5); [feature-31](feature-31-record-boundaries.md) `PRODUCT-D3-BPA-RECORD-BOUNDARIES` (before this feature's D4/D5); [feature-36](feature-36-tenancy-lifecycle.md) `PRODUCT-D3-BPA-TENANCY-LIFECYCLE` (before this feature's D4/D5); [feature-37](feature-37-tenant-isolation.md) `PRODUCT-D3-BPA-TENANT-ISOLATION` (before this feature's D4/D5); [feature-52](feature-52-api-cohort-export.md) `PRODUCT-D3-BPB-API-COHORT-EXPORT` (before this feature's D4/D5); always GRAPH-SETUP, BLUEPRINT-SEMANTICS and this feature's own D1 to D2 to D3 chain. Co-delivered cluster (mutual D3 prerequisites, delivered together): 01, 02, 05, 14, 15, 19, 21, 30, 31, 36, 37, 39, 42, 52, 73. Functional context (informative, not graph edges): [Feature 19 — Finance collection](feature-19-finance-collection.md) (fee policy, obligations, allocation and provider settlement that adjustments act on), [Feature 21 — Identity relationships](feature-21-identity-relationships.md) (payer and sponsor relationships, delegation ceilings); platform prerequisites BP-FIN-ADJUSTMENT-001, BP-FIN-REPORT-001, BP-FIN-AID-001 (controlled-draft parents), BP-EXPORT-001, BP-AUDIT-ATOMICITY-001 and BP-IDENTIFIER-CONTRACT-001.
**Related:** PRODUCT_SPEC requirements BP-FIN-MANUAL-SETTLEMENT-001, BP-FIN-CORRECTION-001, BP-FIN-VIEW-001, BP-FIN-EXPORT-001, BP-FINANCE-ACCOUNTING-EXPORT-001, BP-FINANCE-APPROVAL-POLICY-001, BP-FINANCE-DEBT-ACTION-001, BP-FINANCE-PAYMENT-PLAN-001, BP-FINANCE-VERIFICATION-001, BP-PAYMENT-REFUND-001, BP-AID-POLICY-001, BP-AID-APPLICATION-001, BP-AID-DECISION-001, BP-AID-CREDIT-001, BP-AID-APPEAL-001 (candidates BP-CAND-0034, 0057, 0247 to 0249, 0256 to 0259, 0269 to 0279, 0344, 0476, 0489, 0710); BLUEPRINT.md 2.1, 2.7, chapter 9 (9.1 to 9.9), 12.5, 17.6, 17.12; owner decisions LB-07-FINANCE (OWNER-FINANCE-001), OWNER-EXPORT-001, OWNER-GRANT-001, OWNER-PROVIDER-001; FIRST_SCHOOL_PORTAL_V1 list A rows 38, 40, 42 and list B/C finance rows; ADR-005, ADR-006, ADR-007.

---

## User Stories

### US-18.1: Record an approved cash or bank settlement exactly once
**As a** finance preparer  
**I want to** record a cash or bank settlement with payer, receipt or bank reference, currency, captured amount, allocation proposal and evidence provenance  
**So that** duplicates, reused references, wrong payer, learner, school or currency, stale invoices, over-allocation, concurrent corrections and lost responses create or alter at most one exact settlement, and a manual entry never looks like provider success

**Priority:** P1  
**Independent test:** Record the same bank reference twice concurrently: one settlement results. Record into the wrong school or currency: rejected before posting. A recorded manual settlement has no provider callback or provider-success state.  
**Owned requirements:** BP-FIN-MANUAL-SETTLEMENT-001  
**Acceptance scenarios:** see US-18.1 under Acceptance Criteria

### US-18.2: Append a balanced correction that preserves prior ledger facts
**As a** finance approver  
**I want to** correct a fee, invoice, settlement or allocation by appending a linked, balanced fact  
**So that** stale bases, wrong source or currency, concurrent adjustments and lost responses yield one balanced correction with immutable provenance, and the original invoice, settlement and correction facts stay reconstructable

**Priority:** P1  
**Independent test:** Correct a fee after an invoice is part-settled: a linked credit or superseding fact appears, the old invoice and payment are untouched. Race refund, credit and reversal on one source: none exceeds remaining headroom.  
**Owned requirements:** BP-FIN-CORRECTION-001  
**Acceptance scenarios:** see US-18.2 under Acceptance Criteria

### US-18.3: View financial reports reconciled to one complete cohort
**As a** finance preparer, principal or sponsor with a relationship  
**I want to** view a financial report projection with its scope, source version, currency and completeness  
**So that** the same as-of cohort reconciles across filtered pages and exports by currency, uncertain amounts are shown as such, and a role or sponsor can read only the purpose and resource it is entitled to

**Priority:** P1  
**Independent test:** Compare a paged view and an export for one as-of cohort: totals agree by currency; a payer with settled, pending, disputed and indeterminate amounts sees all four in a complete projection.  
**Owned requirements:** BP-FIN-VIEW-001  
**Acceptance scenarios:** see US-18.3 under Acceptance Criteria

### US-18.4: Export finance data and accounting output under their own authority
**As a** finance approver  
**I want to** generate a financial export from a stable snapshot, and any accounting or tax output only under a separate contract  
**So that** generation, disclosure, download and revocation satisfy the export controls, a partial or capped traversal is never called complete, and a fee receipt never auto-posts an external ledger or claims tax deductibility

**Priority:** P3  
**Independent test:** Export a snapshot while data changes: the export equals the snapshot and says so. Request an accounting export without a jurisdiction contract: unavailable.  
**Owned requirements:** BP-FIN-EXPORT-001, BP-FINANCE-ACCOUNTING-EXPORT-001  
**Acceptance scenarios:** see US-18.4 under Acceptance Criteria

### US-18.5: Take approval thresholds only from reviewed policy
**As a** finance approver  
**I want to** approve adjustments under thresholds that come from a reviewed, versioned, currency-aware policy  
**So that** an absent policy never auto-approves a refund and splitting requests cannot bypass separation of duties

**Priority:** P2  
**Independent test:** Submit refunds with no threshold policy: none auto-approves. Split one large refund into small ones under a configured threshold: aggregate rules still require the second approver.  
**Owned requirements:** BP-FINANCE-APPROVAL-POLICY-001  
**Acceptance scenarios:** see US-18.5 under Acceptance Criteria

### US-18.6: Govern debt actions and payment plans as separate operations with education safeguards
**As a** finance approver and payer  
**I want to** run reminders, penalties, collection actions and payment plans only under their own basis, notice, hardship, dispute and cost policy  
**So that** non-response or late payment never creates a risk score or denies health or education access, silence never creates agreement, and a missed instalment opens a review state instead of ending access

**Priority:** P3  
**Independent test:** Let a payment lapse: no risk score, no access denial. Propose a plan and get silence: no agreement. Miss an instalment: a review state opens and prior terms are preserved on renegotiation.  
**Owned requirements:** BP-FINANCE-DEBT-ACTION-001, BP-FINANCE-PAYMENT-PLAN-001  
**Acceptance scenarios:** see US-18.6 under Acceptance Criteria

### US-18.7: Run aid as separate evidence, decision, award and appeal states
**As a** aid reviewer and applicant  
**I want to** publish an aid policy, accept a minimum-data application, record a reasoned human decision, apply an approved credit and hear an appeal  
**So that** sensitive evidence neither grants nor renews an award, a model score or disability never decides aid, an award is a distinct exact ledger fact and not a payment, and the original decision is never rewritten

**Priority:** P3  
**Independent test:** Submit sensitive evidence: no award is created. Apply an award: a credit ledger fact appears and no invoice balance is edited. Appeal: the original decision is preserved and a correction is appended.  
**Owned requirements:** BP-AID-POLICY-001, BP-AID-APPLICATION-001, BP-AID-DECISION-001, BP-AID-CREDIT-001, BP-AID-APPEAL-001  
**Acceptance scenarios:** see US-18.7 under Acceptance Criteria

### US-18.8: Prove finance with competing effects and real red/green mutations
**As a** verification owner  
**I want to** run an acceptance matrix that detects duplicate cohorts, wrong scope, callback forgery, allocation and refund races, partial paging and post-revocation reconciliation defects  
**So that** finance correctness is demonstrated by controls that can fail, not by green unit tests

**Priority:** P1  
**Independent test:** Mutate each controlling check (scope predicate, idempotency, headroom compare, signature check, completeness) and watch the named acceptance case fail, then restore it and watch it pass.  
**Owned requirements:** BP-FINANCE-VERIFICATION-001  
**Acceptance scenarios:** see US-18.8 under Acceptance Criteria

### US-18.9: Refund settled value through the ledger, never by editing history
**As a** finance approver  
**I want to** request, approve and record one exact refund of a settled source under separation of duties  
**So that** excess or concurrent refunds, stale approvals, provider ambiguity and lost responses retain one refundable headroom, restore the obligations the money had settled, and never label provider success early

**Priority:** P1  
**Independent test:** Request a refund above the settlement's remaining headroom: refused, never clamped. Request and approve with the same actor: refused. Refund an allocated settlement: the applied decision appends the unwinds that restore the obligation. Delete a refund instead of rejecting it: the disabled response, never a deleted fact.  
**Owned requirements:** BP-PAYMENT-REFUND-001  
**Acceptance scenarios:** see US-18.9 under Acceptance Criteria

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
- **FR-009** (BP-GLOBAL-AC-006): Money MUST use exact decimal or integer minor units with an explicit ISO 4217 currency on every value; amounts of different currencies are never combined without an approved conversion contract naming source and rate; a mutable `balance`, "paid" flag, dashboard figure or provider request is never financial truth (BLUEPRINT.md 9.1). Decimal columns serialise to JSON strings and the schema column type MUST be checked on the correct model before any money fix.
- **FR-010** (BP-CAND-0057): Fee definition, fee-version publication, obligation or invoice, settlement, allocation, credit or waiver, refund, reversal, dispute, write-off and correction MUST be separate immutable or versioned facts with currency and provenance; settled rows are never edited or deleted, and a correction appends a compensating or superseding fact with reason, actor, approvals and retained provenance (BLUEPRINT.md 2.7, 9.1).
- **FR-011** (BP-CAND-0269): Refund, reversal, chargeback or dispute, waiver or credit, write-off and correction are distinct transitions under BP-FIN-ADJUSTMENT-001: the source settlement or obligation and its remaining exact headroom are locked or atomically compared, actor, reason, evidence, destination and configured separation of duties are verified, and an external refund follows the provider's idempotent status and reconciliation contract (BLUEPRINT.md 9.5).
- **FR-012** (BP-CAND-0274): Every statement, invoice, receipt, report, export and finance screen MUST be generated from the same complete authoritative row cohort and carry currency, tenant, leaf-school and payer scope, as-of time and version, and source document identity; pagination, filtering or authorization cannot silently truncate a total (BLUEPRINT.md 9.7).
- **FR-013** (BP-CAND-0277): Penalties, restrictions, automatic allocation, debt collection, write-off, reminders and payment plans are disabled by default and each requires its own approved policy; no education, health or safeguarding access is ever denied by a payment state (BLUEPRINT.md 9.8, Finance family boundary).
- **FR-014** (BP-AID-APPEAL-001): the system MUST ensure that submit/decide one aid appeal without rewriting the original decision. Acceptance obligations: [BP-AID-APPEAL-AC-001] standing, timing, reviewer separation, evidence, notice and resulting correction are explicit and auditable. [BP-BLUEPRINT-0272-R03-AC-001] Submitting sensitive evidence neither grants an award nor renews it; a model score or disability never automatically decides aid, and conflicted reviewers cannot open unrelated evidence.
- **FR-015** (BP-AID-APPLICATION-001): the system MUST ensure that submit one minimum-data aid application under a current policy. Acceptance obligations: [BP-AID-APPLICATION-AC-001] duplicate, late, inaccessible, sensitive-data, identity and response-loss cases create one application without eligibility or award inference. [BP-BLUEPRINT-0272-R01-AC-001] Submitting sensitive evidence neither grants an award nor renews it; a model score or disability never automatically decides aid, and conflicted reviewers cannot open unrelated evidence.
- **FR-016** (BP-AID-CREDIT-001): the system MUST ensure that apply one approved aid award/credit with exact-money provenance. Acceptance obligations: [BP-AID-CREDIT-AC-001] budget/concurrency, wrong obligation/currency, partial allocation, revocation and correction conserve awarded/redeemed headroom. [BP-BLUEPRINT-0273-R01-AC-001] An award creates neither payment success nor a mutable invoice balance; a credit is a distinct exact ledger fact and a sponsor cannot read family or academic details by funding it.
- **FR-017** (BP-AID-DECISION-001): the system MUST ensure that record one authorized reasoned aid decision. Acceptance obligations: [BP-AID-DECISION-AC-001] opaque automation cannot decide; reviewer conflict, stale policy/budget, duplicate decision, notice and appeal retain one human-accountable outcome. [BP-BLUEPRINT-0272-R02-AC-001] Submitting sensitive evidence neither grants an award nor renews it; a model score or disability never automatically decides aid, and conflicted reviewers cannot open unrelated evidence.
- **FR-018** (BP-AID-POLICY-001): the system MUST ensure that publish/supersede one scholarship/sponsor/aid policy. Acceptance obligations: [BP-AID-POLICY-AC-001] eligibility inputs, authority, fairness, conflicts, notice/appeal, currency/accounting and version effective time must be approved before any application control appears. [BP-BLUEPRINT-0271-R01-AC-001] A funding programme without current eligibility, prohibited-proxy, appeal, currency and headroom policy cannot decide or disburse aid; absence of a grade or income field does not create a default rejection.
- **FR-019** (BP-FIN-CORRECTION-001): the system MUST ensure that append one authorized financial correction that preserves prior ledger facts. Acceptance obligations: [BP-FIN-CORRECTION-AC-001] stale base, wrong source/currency, concurrent adjustment and response loss yield one balanced correction and immutable provenance. [BP-BLUEPRINT-0034-R02-AC-001] Withdraw a learner with active memberships and settled/published history: only active operational memberships close; corrections append links and prior financial/academic facts remain intact. [BP-BLUEPRINT-0248-R01-AC-001] Change an invoice policy and process a refund: original invoice, settlement and correction facts remain reconstructable and a mutable balance cannot replace them. [BP-BLUEPRINT-0256-R02-AC-001] Correct a fee after an invoice is issued and partly settled: issue a linked credit/superseding fact without modifying the old invoice or payment record. [BP-BLUEPRINT-0269-R06-AC-001] Race refund, credit and reversal on one settled source: no transition exceeds remaining headroom; provider refund timeout stays indeterminate and original receipts remain attributable. [BP-BLUEPRINT-0489-R03-AC-001] Correct a payment or published grade and request generic deletion; append linked correction and reconcile lawful copies/holds rather than overwrite or delete immutable history.
  - *Portal, correction approver (FR-019.a, 2026-12-23).* A person who holds `BP-FIN-CORRECTION-001:APPROVE` and no role label MUST reach the corrections waiting for approval from the menu and approve or refuse. A preparer gets no menu entry for that screen, and a decision they send is refused by the server with the refusal shown. *Verified by:* `apps/portal/src/tests/pages/finance/finance-approver-screens.test.tsx`.
- **FR-020** (BP-FIN-EXPORT-001): the system MUST ensure that generate one authorized financial export from a stable source snapshot. Acceptance obligations: [BP-FIN-EXPORT-AC-001] generation, disclosure, download/revocation and irreversible recipient behavior satisfy `BP-EXPORT-001` without calling a partial/capped/live traversal complete. [BP-BLUEPRINT-0274-R02-AC-001] A filtered paginated view and export for the same as-of cohort agree exactly by currency; no unauthorized rows, omitted pages or implicit conversion alters totals. [BP-BLUEPRINT-0275-R02-AC-001] A finance role or sponsor cannot read a sibling school payer history; relationship revocation denies new document capability issuance or renewal at the next authoritative boundary. A previously issued direct-byte capability remains bounded by its declared expiry, or an approved proxy applies its request/range/chunk cutoff. No immediate recall of disclosed bytes is claimed; list counts reveal no unauthorized learners.
- **FR-021** (BP-FIN-MANUAL-SETTLEMENT-001): the system MUST ensure that authorized staff may record an approved cash or bank settlement only with payer, receipt/reference, currency, captured amount, allocation and evidence provenance. Manual entry never impersonates provider success and its correction/reversal remains append-only. Acceptance obligations: [BP-FIN-MANUAL-SETTLEMENT-AC-001] Duplicate/replayed recording, reused receipt or bank references, wrong payer/learner/school/currency, stale invoice, over-allocation, concurrent correction and lost response cannot create or silently alter more than one exact settlement. A manual settlement has no provider callback or provider-success state. [BP-BLUEPRINT-0057-R01-AC-001] Creating an invoice must not mark settlement or imply refund approval; each amount retains currency and source transition through correction. [BP-BLUEPRINT-0247-R02-AC-001] A declared finance parent, installed route or provider SDK must not enable invoicing, manual settlement, penalties or a provider operation; an approved atomic operation can be admitted only with its own profile evidence. [BP-BLUEPRINT-0258-R01-AC-001] Record cash and bank evidence under separate reference namespaces; neither can emit a provider-success state, and wrong school/payer/currency is rejected before posting. A cash or verified-bank command missing its captured date, custody/evidence provenance or source-reference namespace is rejected before a settlement fact is committed. Altering those fields on replay cannot overwrite the committed record; authorized correction creates linked provenance without claiming provider settlement. [BP-BLUEPRINT-0259-R01-AC-001] Two concurrent submissions reuse the same bank reference and two corrections compete for remaining value: at most one valid effect occurs and the printed receipt cannot establish settlement. [BP-BLUEPRINT-0344-R01-AC-001] An SMS, STK/USSD screen or browser redirect cannot mark settlement; ambiguous bank matching remains a proposal unless exact authoritative account/intent/reference binding is proved. [BP-BLUEPRINT-0710-R03-AC-001] Lose provider response for a contribution, then retry and send a manual receipt; the original authentic settlement identity remains authoritative with no duplicate charge.
- **FR-022** (BP-FIN-VIEW-001): the system MUST ensure that view one authorized financial report projection. Acceptance obligations: [BP-FIN-VIEW-AC-001] scope/filter/source version, row currency, completeness and estimates reconcile to the same authoritative cohort under concurrent change. [BP-BLUEPRINT-0249-R02-AC-001] A payer with settled, pending, disputed and indeterminate amounts receives a complete currency-grouped as-of projection; paging cannot remove an obligation from the total. [BP-BLUEPRINT-0274-R01-AC-001] A filtered paginated view and export for the same as-of cohort agree exactly by currency; no unauthorized rows, omitted pages or implicit conversion alters totals. [BP-BLUEPRINT-0275-R01-AC-001] A finance role or sponsor cannot read a sibling school payer history; relationship revocation denies new document capability issuance or renewal at the next authoritative boundary. A previously issued direct-byte capability remains bounded by its declared expiry, or an approved proxy applies its request/range/chunk cutoff. No immediate recall of disclosed bytes is claimed; list counts reveal no unauthorized learners. [BP-BLUEPRINT-0476-FRESH012-AC-001] Issue an obligation from an approved fee version, record distinct authenticated/manual settlement, allocate exact money, append a permitted correction/refund and render the source-bound report. Each stage has its own identity and admission; initiation alone cannot settle, correction cannot erase history and reports reconcile by currency and complete cohort.
- **FR-023** (BP-FINANCE-ACCOUNTING-EXPORT-001): Control prerequisite (never an operation by itself): the system MUST ensure that accounting and tax exports require separate semantic authority. Acceptance obligations: [BP-FINANCE-ACCOUNTING-EXPORT-AC-001] A fee receipt cannot auto-post an external ledger or claim tax deductibility; an admitted export reconciles debit/credit meaning and target-system acknowledgement under a versioned jurisdiction/accounting contract.
- **FR-024** (BP-FINANCE-APPROVAL-POLICY-001): Control prerequisite (never an operation by itself): the system MUST ensure that financial approval thresholds come only from reviewed policy. Acceptance obligations: [BP-FINANCE-APPROVAL-POLICY-AC-001] Absent threshold policy never auto-approves a refund; a configured threshold is currency-aware, versioned and cannot bypass required separation of duties through splitting requests.
- **FR-025** (BP-FINANCE-DEBT-ACTION-001): Control prerequisite (never an operation by itself): the system MUST ensure that debt actions are separate governed operations with education safeguards. Acceptance obligations: [BP-FINANCE-DEBT-ACTION-AC-001] Non-response and late payment never create a risk score or deny health/education access; each reminder, penalty and collection action needs its own basis, notice, hardship, dispute and cost policy.
- **FR-026** (BP-FINANCE-PAYMENT-PLAN-001): the system MUST ensure that payment plans require explicit agreement and recoverable state transitions. Acceptance obligations: [BP-FINANCE-PAYMENT-PLAN-AC-001] A proposal or silence cannot create agreement; missed installment opens the specified review state rather than terminating school access, and renegotiation preserves prior terms. A support or aid referral from a payment-plan case does not grant academic, counseling or conduct actors access to payer history, private terms or family finance evidence. Only the separately authorized minimum referral fields are disclosed; denial and later relationship revocation do not alter the agreed plan history.
- **FR-027** (BP-FINANCE-VERIFICATION-001): Control prerequisite (never an operation by itself): the system MUST ensure that finance proof exercises authoritative boundaries and competing effects. Acceptance obligations: [BP-FINANCE-VERIFICATION-AC-001] The acceptance matrix must detect duplicate cohorts, wrong scope, callback forgery, allocation/refund races, partial paging and post-revocation reconciliation defects with actual RED/GREEN mutations. The finance evidence matrix separately names and exercises decimal rounding and multiple currencies; stale enrollment/policy; reused references; under-, over- and unallocated value; callback canonicalization, replay and callback-before-initiation; timeout, late success and provider outage; dispute/reversal; document-version reconciliation; relationship revocation and offline duplicate replay. A missing or stale result for any named boundary prevents that boundary's completion; mocks and sandbox results remain labeled and cannot establish live settlement.
- **FR-028** (BP-FIN-MANUAL-SETTLEMENT-001, BP-FIN-CORRECTION-001; INV-MONEY-017, INV-AUTHZ-007): The ledger operations of this feature MUST be the only write contract for school-fee money. Every legacy writer in the current-state inventory below that creates, edits, deletes, reconciles or redeems money (`POST /finance/payments`, `POST /financial/payments`, `POST /finance/payments/pending`, `PATCH /finance/payments/:id`, `POST /finance/payments/:id/reconcile`, `POST /finance/reconciliation`, `/reconciliation/auto-match`, `/reconciliation/match`, `POST /finance/credit-notes/:creditNoteId/apply`, `POST /finance/refunds`, `/refunds/full`, `/refunds/:id/approve|reject|process`, `DELETE /finance/refunds/:id`, `POST /finance/payment-plans`, `PATCH /finance/payment-plans/:planId/installments/:installmentId`) MUST, before any list A row is admitted, either delegate to the same ledger service, DTO, idempotency contract, capability and audit write as its replacement operation, or answer the standard disabled response at the server. No second path may write `payments`, `invoices.amount_paid`/`balance`, `refunds` or `credit_notes` outside that contract, and the provider initiation routes (`/finance/payments/mtn|airtel/initiate`) stay disabled with Feature 19.
- **FR-029** (BP-PAYMENT-REFUND-001, BP-FIN-MANUAL-SETTLEMENT-001, BP-FIN-CORRECTION-001; INV-MONEY-014, INV-MONEY-016, INV-MONEY-017, INV-MONEY-018, INV-MONEY-023): The ledger refund operation MUST be the only write contract for refunded school-fee value. It is IN the first-school profile by the owner decision of 2026-11-25 ("Build ledger refunds now"), which supersedes OWNER-FINANCE-001's "refund, credit, waiver and discount rows stay disabled" clause for refunds only; its operations are `finance.refund.request` (request) and `finance.refund.approve` (decide), with list reads under `finance.adjustment.read`. A refund MUST be recorded as one appended `ledger_adjustments` fact of `kind = 'refund'` against exactly one conclusively settled source (a `collection_settlements` row in state `captured` or `manual`) in the same tenant and ADR-006 leaf school, in the source settlement's currency, with reason, evidence, destination and cash/bank custody provenance, requested by one actor holding `finance.refund.request` and decided by a different actor holding `finance.refund.approve`; it MUST NOT exceed the source's single remaining headroom across refunds AND reversals, MUST append in the same transaction the allocation unwinds that release the allocated part it consumes, and MUST NOT edit or delete a settlement, allocation, obligation, correction or prior refund. **CTO-DEFAULT-2026-11-25:** no amount threshold exists or may be invented — every refund needs its distinct approver whatever its amount, per FR-024 and BLUEPRINT 9.5 ("There is no Blueprint auto-approval threshold"), and split-request aggregation stays unavailable until BP-FINANCE-APPROVAL-POLICY-001 is admitted. **CTO-DEFAULT-2026-11-25:** the lifecycle is exactly `requested -> applied | rejected`; there is no requester withdraw state, `DELETE /finance/refunds/:id` answers the standard disabled response, and an unwanted request is rejected by a second actor. **CTO-DEFAULT-2026-11-25:** the V1 destination vocabulary is the closed set `cash | bank`, each applied refund naming its destination and, for cash, the payout custody evidence; `provider_account` and `credit_note` are refused until a provider refund operation or a production-reachable credit redemption path is admitted (INV-MONEY-014), and this closes the schema gap D-8 by requiring `destination_kind` and `destination_ref` columns on `ledger_adjustments` in one additive migration. A provider-settled capture is refundable only through an admitted provider refund operation with its own `catalogue_operation_id`, reservation and indeterminate state; a manual refund never carries a provider-success state, and, until a provider is admitted, `POST /payments/stripe/refund` answers the standard disabled response. **CTO-DEFAULT-2026-11-25:** the legacy `refunds` table becomes read-only history; its live rows keep counting as holds against the settlement's headroom until terminal (D-12), nothing here backfills, converts or deletes them, and a row whose currency or amount is not exactly representable is quarantined for an owner-approved reconciliation instead of defaulted. `POST /finance/refunds` and `POST /finance/refunds/full` request (full computes the amount server-side from remaining headroom and accepts no client amount), `POST /finance/refunds/:id/approve|reject` decide, `POST /finance/refunds/:id/process` confirms only an already-applied ledger outcome and MUST never transition `requested -> applied` itself, and `DELETE /finance/refunds/:id` is not a ledger transition. Acceptance obligations: [BP-PAYMENT-REFUND-AC-001] excess/concurrent refund, stale approval, provider ambiguity, late outcome and lost response retain one refundable headroom and never label provider success early. [BP-BLUEPRINT-0058-R05-AC-001] Race refund/allocation with a late authenticated callback: conserve captured amount by account/currency and keep ambiguous outcomes reserved until reconciliation. [BP-BLUEPRINT-0269-R01-AC-001] Race refund, credit and reversal on one settled source: no transition exceeds remaining headroom; provider refund timeout stays indeterminate and original receipts remain attributable. [BP-FIN-REFUND-DELEGATION-AC-001] Every legacy refund writer either delegates to this one ledger service, DTO, idempotency contract, capability and audit write, or answers the single registered disabled response before any domain read.

**FR-028 refund-route dispositions (target; the inventory table below is today's state).** The seven refund writers are the part of FR-028's inventory that FR-029 now owns. Until FR-029's operation and its schema are admitted, all seven stay `LIVE` in `backend/src/finance-adjustments/finance-legacy-writers.inventory.ts`, so `legacyFinanceWritersDisposed()` stays false and the feature-18 admission guard still refuses every ledger operation. The target disposition per route, which Lane B implements with `@LegacyFinanceWriterRoute()` retained on every handler and the route-inventory test's fail-closed rule for a decorated handler with no entry:

| Route | Target disposition | Contract it must reach |
|---|---|---|
| `POST /finance/refunds` | `DELEGATED` | Ledger refund request under `finance.refund.request`; DTO adapter that forbids unknown fields and refuses a client-supplied currency that is not the source settlement's |
| `POST /finance/refunds/full` | `DELEGATED` | Same request; the amount is the server-computed remaining headroom, no client amount, refused at zero headroom |
| `POST /finance/refunds/:id/approve` | `DELEGATED` | Ledger decision `applied` under `finance.refund.approve` by an actor distinct from the requester |
| `POST /finance/refunds/:id/reject` | `DELEGATED` | Ledger decision `rejected` under `finance.refund.approve`; releases exactly that request's reservation |
| `POST /finance/refunds/:id/process` | `DELEGATED` | Confirms only an already-applied ledger outcome; it never performs the approval transition |
| `DELETE /finance/refunds/:id` | `DISABLED` | CTO-DEFAULT-2026-11-25: append-only, no withdraw or delete; answers the registered disabled response before any domain read |
| `POST /payments/stripe/refund` | `DISABLED` | No provider refund operation is admitted; FR-028 permits the standard disabled response, and provider delegation belongs to the provider lane (OQ-1) |

The count is five delegated and two disabled. CTO-DEFAULT-2026-11-25's "the other six refund routes delegate" is read as the six non-Stripe refund routes, of which the delete is disabled by the same decision's no-withdraw default; that reading is recorded here as binding for this spec and the owner may override it.

### Global acceptance applicability (BP-GLOBAL-AC-013, generated from the register)

Every owned row carries the per-row cells of `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv` columns `BP_GLOBAL_AC_001..013`. Under BP-GLOBAL-AC-013 and PRODUCT_SPEC section 6 an `APPLIES` cell is discharged by this spec's FRs, Gherkin scenarios and Definition of Done (security/isolation in Data Ownership & Isolation and Security, Privacy & Offline; accessibility in UX Content; offline in Security, Privacy & Offline; operations in Observability & Operations; release in Release Status), and a `PENDING` cell is an open owner/reviewer disposition that blocks approval and activation of the row; it is never read as satisfied.

| Rows | Record kind / profile | `APPLIES` | `PENDING` |
|------|-----------------------|-----------|-----------|
| `BP-AID-APPEAL-001`, `BP-AID-APPLICATION-001`, `BP-AID-CREDIT-001`, `BP-AID-DECISION-001`, `BP-AID-POLICY-001`, `BP-FIN-CORRECTION-001`, `BP-FIN-EXPORT-001`, `BP-FIN-MANUAL-SETTLEMENT-001`, `BP-FIN-VIEW-001`, `BP-PAYMENT-REFUND-001` | ATOMIC_REQUIREMENT / PILOT_TEMPLATE_UNAPPROVED | 001..004, 006..013 | 005 |
| `BP-FINANCE-ACCOUNTING-EXPORT-001`, `BP-FINANCE-APPROVAL-POLICY-001`, `BP-FINANCE-DEBT-ACTION-001`, `BP-FINANCE-VERIFICATION-001` | CONTROL_PREREQUISITE / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |
| `BP-FINANCE-PAYMENT-PLAN-001` | ATOMIC_REQUIREMENT / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |

---

## Assumptions

- FIRST_SCHOOL_PORTAL_V1 (a DRAFT, unapproved profile) proposes `BP-FIN-MANUAL-SETTLEMENT-001` (row 38), `BP-FIN-CORRECTION-001` (row 40) and `BP-FIN-VIEW-001` (row 42) as proposed ENABLED (draft, unapproved); `BP-FIN-EXPORT-001` is list B (disabled by default, OWNER-EXPORT-001); the five aid rows are list C (disabled); the five finance control and collection-policy rows are unlisted. By the owner decision of 2026-11-25 ("Build ledger refunds now") `BP-PAYMENT-REFUND-001` (register row 100) leaves list B and is proposed list A through the ledger refund operation (FR-029, `finance.refund.request` / `finance.refund.approve`); the profile file itself still says list B, so the profile revision and the `BP_GLOBAL_AC_005` disposition remain owner/reviewer acts before any refund row can be admitted. Blueprint 9 states that no finance operation is currently product-approved or profile-enabled and that manual settlement is also PENDING_OWNER_DECISION; nothing here enables any of them.
- Per OWNER-FINANCE-001 (LB-07-FINANCE, decided by the delegated session, not owner-approved): manual cash and bank recording only; one currency with exact minor units; the preparer of a fee-policy draft is not the approver who publishes it; corrections and reversals need a finance approver who is not the preparer; allocation is an explicit act of the preparer unless the school's written policy states a rule; no cheques at receipt; BrightPath computes no tax; refund, credit, waiver and discount rows stay disabled and any such event goes through `BP-FIN-CORRECTION-001` with a reason and approver or stays on paper. **Superseded for refunds only by the owner decision of 2026-11-25 ("Build ledger refunds now"):** refunds are admitted as the ledger refund operation of FR-029 under `finance.refund.request` / `finance.refund.approve`; credits, waivers and discounts stay disabled and still go through `BP-FIN-CORRECTION-001`. The school's fee schedule, accepted methods and roles are due by 2026-11-13.
- No payment provider (M-Pesa, MTN MoMo, Airtel Money, Stripe) is enabled or claimed in the first-school profile; provider-settlement rows live in Feature 19 and stay disabled. A manual settlement never carries a provider state.
- The live `finance`, `financial` and `billing` modules are current-state evidence only. `billing` is SaaS subscription billing (owned by the subscription features) and is out of scope; the school-fee `finance` and `financial` modules are the evidence base here.
- The school's currency is one value (profile section 7). Currency defaults compiled into code (the live schema defaults several columns to "KES" and "USD") are not policy.
- Fine, aid, hardship and collection policy values are school facts (LB-07); none is invented here.

## Edge Cases

- The same bank reference is submitted twice concurrently, or a cash receipt number collides with a bank reference: cash and bank use separate reference namespaces; at most one valid effect; a printed receipt cannot establish settlement.
- A settlement is recorded without its captured date, custody or evidence provenance or source-reference namespace: rejected before any settlement fact exists; altering those fields on replay cannot overwrite the committed record.
- A settlement names a payer, learner, school or currency that does not match the obligation: rejected before posting.
- A settlement exceeds the obligation or is allocated twice: over-allocation fails closed; unallocated value stays visibly unallocated.
- A correction is submitted against a stale base or the wrong currency: refused; one balanced correction results from a retried valid request.
- Refund, credit and reversal race on one settled source: none exceeds remaining headroom; a provider refund timeout stays indeterminate.
- A refund names a provider-settled capture, a destination outside `cash | bank`, a currency other than the source settlement's, or a cash refund with no payout custody evidence: refused before any ledger fact; only an admitted provider refund operation may act on a provider capture.
- A refund is deleted or withdrawn instead of rejected: the registered disabled response; the append-only fact admits only `requested -> applied | rejected`, and a rejected request releases exactly its own reservation.
- A paged view and an export are produced while rows change: both state the same as-of version and agree by currency; an estimate is labelled.
- A finance role or sponsor requests a sibling school's payer history: denied; list counts reveal no unauthorized learners.
- A previously issued document download capability remains valid until its declared expiry after a relationship is revoked: no immediate recall of disclosed bytes is claimed; new capability issuance is denied.
- Refunds are split into pieces below a threshold: aggregate rules still require the configured separation of duties.
- A payment lapses: no risk score, penalty or access denial appears; no reminder is sent unless an approved policy defines grace, notice, hardship and appeal.
- A payment plan proposal is ignored: silence is not agreement; a missed instalment opens a review state.
- An aid application includes disability or bereavement evidence: no award is created; conflicted reviewers cannot open unrelated evidence.
- A sponsor funds a credit: the sponsor sees no family or academic details; the credit is a distinct ledger fact.

## Success Criteria

- **SC-001**: All 29 requirements and the 36 acceptance criteria of FR-001..FR-028 have a Gherkin scenario, 180 Test Coverage Map rows and an anchor that fails when its guarantee is removed (BP-GLOBAL-AC-012); the five register acceptance criteria and the delegation criterion that FR-029 adds are discharged by US-18.9 in this file and, until a catalogue rebind admits this feature's own refund anchors, by the Feature 19 ledger suite `backend/src/finance-collection/ledger/refund-reversal-dispute-race.us-19.9.spec.ts`.
- **SC-002**: Parallel manual settlements with one reference, parallel corrections on one source and parallel refund/credit/reversal yield exactly one valid effect each and never exceed remaining headroom (stress loop with injected failures).
- **SC-003**: No settled payment, issued invoice or correction row is edited or deleted in place by any code path (static check plus database-level enforcement); every correction appends a linked row.
- **SC-004**: A filtered paginated view and its export for one as-of cohort agree exactly by currency in every tested cohort, including cohorts larger than one page and containing pending, disputed and indeterminate amounts.
- **SC-005**: No finance operation outside list A is reachable in the first-school profile; no payment provider operation is reachable at all.

---

## Data Ownership & Isolation

Authority is never inferred from a role label, rank or wildcard (`docs/architecture/RBAC.md`). The authoritative boundary is NestJS authorization plus explicit tenant and school/resource predicates; client navigation and guards are presentation only. Backend Prisma runs as `service_role` and bypasses RLS, so RLS independently protects non-bypassing roles but can never repair an unscoped backend query. The ADR-006 topology applies: one group root, one school per leaf, with sibling leaves isolated from each other.

| Rule | Requirement |
|---|---|
| Tenant and school scope | Every settlement, allocation, correction, report row, export, aid record and plan carries `tenant_id` and the leaf `organization_id` (several live tables hold `organization_id` as nullable; it must be required). Every query predicates both; a cross-school payer, learner or invoice reference is refused. |
| Payer and sponsor | A payer sees and settles only delegated obligations; a sponsor sees only what a sponsor-purpose relationship allows (Feature 21) and never learner identity, family circumstances, grades or attendance by funding. |
| Capabilities | Distinct capabilities: `finance.settlement.record`, `finance.correction.append`, `finance.correction.approve`, `finance.refund.request`, `finance.refund.approve`, `finance.adjustment.read`, `finance.report.view`, `finance.export.generate`, `finance.export.retrieve`, `finance.policy.threshold`, `finance.plan.agree`, `aid.policy.publish`, `aid.application.review`, `aid.decision.record`, `aid.credit.apply`, `aid.appeal.decide`. "Finance", "owner", "principal", guardian or sponsor is never blanket permission. |
| Separation of duties | The preparer of a settlement or correction is not its approver (OWNER-FINANCE-001, LB-07); a refund is requested and decided by two different actors whatever its amount (FR-029); an aid reviewer with a conflict is excluded; the appeal decider differs from the original decider. |
| Reads and downloads | Revalidate current purpose and resource authority at issue and renewal; bytes use a short-lived one-purpose capability or backend proxy; lists minimise learner identity and use stable cursors without leaking unauthorized counts. |
| Support | Platform and support access to finance is a separate time-bound, reason-required, approved and alerted path. |
| Audit | Every settlement, correction, approval, export, plan state and aid transition writes an atomic audit fact bound to its intent id and ledger identity. |

---

## Key Entities

- **ManualSettlement**: cash or verified-bank settlement fact with payer, school, receipt or bank reference in its own namespace, captured date, amount and currency, custody and evidence provenance; carries no provider state.
- **Allocation**: explicit assignment of settled value to obligations; unallocated value stays visible.
- **FinancialCorrection**: appended compensating or superseding fact linked to its source with reason, actor, approver and balanced entries.
- **HeadroomReservation**: atomic compare or lock of the remaining exact value of a settled source or obligation.
- **ReportProjection**: derived as-of projection over a complete authoritative cohort with scope, version, currency and completeness.
- **FinanceExport**: snapshot-bound export with disclosure, download capability, revocation record and irreversible-recipient notice.
- **ApprovalThresholdPolicy**: reviewed, versioned, currency-aware thresholds; absent means no auto-approval.
- **CollectionAction**: reminder, penalty or collection step governed by its own basis, notice, hardship, dispute and cost policy; **PaymentPlan** with explicit proposal, agreement and instalment states.
- **AidPolicy / AidApplication / AidDecision / AidCredit / AidAppeal**: separate states; the credit is an exact ledger fact.
- **FinanceAcceptanceMatrix**: named adversarial cases with real red/green mutation evidence.

---

## API Requirements

NestJS is the only business API. Only the list A rows are proposed for the first school; every other operation stays disabled. Lists use cursor pagination (limit 1..100) with declared completeness; every mutation carries an `intent_id`; money is an exact decimal string with a currency code.

| Operation | Method and path (proposed) | Purpose | Authorization predicate | Idempotency |
|---|---|---|---|---|
| Record manual settlement | `POST /finance/settlements/manual` | Cash or bank settlement with provenance and an allocation proposal | `finance.settlement.record` for the leaf; payer, learner, school and currency all match the obligation | `ZERO_OR_ONE`; unique (tenant, namespace, reference) |
| Allocate settlement | `POST /finance/settlements/:id/allocations` | Explicit allocation (see Feature 19) | `finance.settlement.allocate` | `ZERO_OR_ONE` |
| Append correction | `POST /finance/corrections`, `POST /finance/corrections/:id/approve` | Linked compensating or superseding fact; approver differs from preparer | `finance.correction.append` then `finance.correction.approve`; headroom compare-and-set | `ZERO_OR_ONE` |
| Ledger refund | `POST /finance/refunds` (request), `POST /finance/refunds/:id/decision` (approve or reject), `GET /finance/refunds` (list) | One appended `ledger_adjustments` fact of `kind = 'refund'` against one conclusively settled source, with destination and cash/bank custody evidence (FR-029) | `finance.refund.request` then `finance.refund.approve` by a distinct actor; `finance.adjustment.read` for the list; one-settlement headroom compare-and-set across refunds and reversals | `ZERO_OR_ONE`; unique (tenant, `intent_id`) |
| Report projection | `GET /finance/reports/:kind?asOf=&after=&limit=` | Complete as-of cohort, currency-grouped | `finance.report.view` for scope; completeness flag | read-only |
| Generate / retrieve export | `POST /finance/exports`, `GET /finance/exports/:id` | Snapshot export with short-lived capability | `finance.export.generate` / `finance.export.retrieve`; revalidated at issue and renewal | `ZERO_OR_ONE` |
| Threshold policy | `POST /finance/approval-policies` | Versioned thresholds | `finance.policy.threshold` by an approver distinct from the preparer | `ZERO_OR_ONE` |
| Payment plan | `POST /finance/payment-plans`, `POST .../accept`, `POST .../renegotiate` | Explicit states; no silent acceptance | `finance.plan.agree`; payer acceptance recorded as an act | `ZERO_OR_ONE` |
| Aid | `POST /aid/policies`, `POST /aid/applications`, `POST /aid/decisions`, `POST /aid/credits`, `POST /aid/appeals` | Separate aid states | `aid.*` capabilities; conflict checks | `ZERO_OR_ONE` |

**Rate limits (provisional values per SECURITY_SPEC 1.2; LB-34 calibration replaces them with measured values and an abuse-test receipt).** Counters live in the shared `PostgresThrottlerStorage` and fail closed; over-limit answers `429` with `Retry-After` and no scope hint. Per principal: settlement, allocation, correction, approval, threshold, plan and aid mutations `@Throttle({ long: { limit: 20, ttl: 60_000 } })` (a cashier desk records well under this; a same-intent retry is answered from the idempotency record and still counts); report projections `@Throttle({ long: { limit: 30, ttl: 60_000 } })`; export generation and retrieval `@Throttle({ long: { limit: 10, ttl: 60_000 } })` (the export-class convention of feature 74).

Error codes: `400` DTO, `401`, `403` capability missing, `404` uniform for out-of-scope ids, `409` headroom, reference or version conflict, `422` missing provenance, policy version or currency mismatch, `429`. No operation accepts a client-supplied tenant, school, actor or currency authority. A manual settlement response contains no provider status field. OpenAPI is regenerated through `swagger:export`; clients by the pinned scripts only.

### Existing operations in the live repository (current-state inventory, read-only evidence; not approval)

| Method | Path | Handler | Controller | Declared role/capability guard |
|---|---|---|---|---|
| `GET` | `/finance/analytics/monthly-revenue` | `monthlyRevenue` | `finance-analytics.controller.ts` | ...FIN_ROLES |
| `GET` | `/finance/analytics/mrr` | `mrr` | `finance-analytics.controller.ts` | ...FIN_ROLES |
| `GET` | `/finance/analytics/avg-invoice` | `avgInvoice` | `finance-analytics.controller.ts` | ...FIN_ROLES |
| `GET` | `/finance/analytics/collection-rate` | `collectionRate` | `finance-analytics.controller.ts` | ...FIN_ROLES |
| `GET` | `/finance/analytics/payment-methods` | `paymentMethods` | `finance-analytics.controller.ts` | ...FIN_ROLES |
| `GET` | `/finance/analytics/payments` | `paymentAnalytics` | `finance-analytics.controller.ts` | ...FIN_ROLES |
| `GET` | `/finance/overdue-fees` | `overdueFees` | `finance-dashboard.controller.ts` | ...READ_ROLES |
| `GET` | `/finance/payment-plans` | `paymentPlans` | `finance-dashboard.controller.ts` | ...READ_ROLES |
| `GET` | `/finance/payment-plans/detailed` | `paymentPlansDetailed` | `finance-dashboard.controller.ts` | ...READ_ROLES |
| `PATCH` | `/finance/payment-plans/:planId/installments/:installmentId` | `recordInstallmentPayment` | `finance-dashboard.controller.ts` | UserRole.ADMIN, UserRole.FINANCE, UserRole.BURSAR |
| `POST` | `/finance/payments/mtn/initiate` | `mtn` | `finance-gateway-payments.controller.ts` | ...PAYMENT_ROUTE_ROLES |
| `POST` | `/finance/payments/airtel/initiate` | `airtel` | `finance-gateway-payments.controller.ts` | ...PAYMENT_ROUTE_ROLES |
| `GET` | `/finance/payments/unreconciled` | `unreconciledPayments` | `finance-payments-extra.controller.ts` | ...FIN_ROLES |
| `GET` | `/finance/payments/export-page` | `exportPaymentsPage` | `finance-payments-extra.controller.ts` | ...FIN_ROLES |
| `GET` | `/finance/payments/check-duplicate` | `checkDuplicate` | `finance-payments-extra.controller.ts` | ...FIN_ROLES |
| `POST` | `/finance/payments/pending` | `createPending` | `finance-payments-extra.controller.ts` | ...FIN_ROLES |
| `PATCH` | `/finance/payments/:id` | `updatePayment` | `finance-payments-extra.controller.ts` | UserRole.ADMIN, UserRole.FINANCE |
| `POST` | `/finance/payments` | `createPayment` | `finance-payments.controller.ts` | UserRole.ADMIN, UserRole.FINANCE, UserRole.BURSAR |
| `POST` | `/finance/payments/:id/reconcile` | `reconcilePayment` | `finance-payments.controller.ts` | UserRole.ADMIN, UserRole.FINANCE, UserRole.BURSAR |
| `GET` | `/finance/payments` | `findAllPayments` | `finance-payments.controller.ts` | UserRole.ADMIN, UserRole.FINANCE, UserRole.BURSAR |
| `GET` | `/finance/payments/recent` | `getRecentPayments` | `finance-payments.controller.ts` | UserRole.ADMIN, UserRole.FINANCE, UserRole.BURSAR |
| `GET` | `/finance/payments/by-invoices` | `getPaymentsByInvoices` | `finance-payments.controller.ts` | UserRole.ADMIN,     UserRole.FINANCE,     UserRole.BURS |
| `GET` | `/finance/payments/:id` | `findOnePayment` | `finance-payments.controller.ts` | SchoolCapabilityGuard `BP-STATEMENT-VIEW-001` |
| `GET` | `/finance/payments/unmatched` | `unmatched` | `finance-reconciliation-candidates.controller.ts` | UserRole.ADMIN, UserRole.FINANCE |
| `GET` | `/finance/payments/quarantine` | `quarantinePage` | `finance-reconciliation-candidates.controller.ts` | UserRole.ADMIN |
| `GET` | `/finance/credit-notes` | `listCreditNotes` | `finance-reconciliation.controller.ts` | ...RECONCILIATION_ROLES |
| `POST` | `/finance/credit-notes/:creditNoteId/apply` | `applyCreditNote` | `finance-reconciliation.controller.ts` | ...RECONCILIATION_ROLES |
| `GET` | `/finance/reconciliation/history` | `getReconciliationHistory` | `finance-reconciliation.controller.ts` | ...RECONCILIATION_ROLES |
| `POST` | `/finance/reconciliation` | `reconcilePaymentManual` | `finance-reconciliation.controller.ts` | ...RECONCILIATION_ROLES |
| `POST` | `/finance/reconciliation/auto-match` | `autoMatchPayments` | `finance-reconciliation.controller.ts` | ...RECONCILIATION_ROLES |
| `POST` | `/finance/reconciliation/match` | `matchPayment` | `finance-reconciliation.controller.ts` | ...RECONCILIATION_ROLES |
| `POST` | `/finance/refunds/:id/approve` | `approveRefund` | `finance-refunds-workflow.controller.ts` | UserRole.ADMIN, UserRole.PRINCIPAL |
| `POST` | `/finance/refunds/:id/reject` | `rejectRefund` | `finance-refunds-workflow.controller.ts` | UserRole.ADMIN, UserRole.PRINCIPAL |
| `POST` | `/finance/refunds/:id/process` | `processRefund` | `finance-refunds-workflow.controller.ts` | UserRole.ADMIN, UserRole.FINANCE |
| `DELETE` | `/finance/refunds/:id` | `deleteRefund` | `finance-refunds-workflow.controller.ts` | UserRole.ADMIN |
| `POST` | `/finance/refunds/full` | `createFullRefund` | `finance-refunds.controller.ts` | UserRole.ADMIN, UserRole.FINANCE, UserRole.BURSAR |
| `POST` | `/finance/refunds` | `createRefund` | `finance-refunds.controller.ts` | UserRole.ADMIN, UserRole.FINANCE, UserRole.BURSAR |
| `GET` | `/finance/refunds` | `findAllRefunds` | `finance-refunds.controller.ts` | UserRole.ADMIN, UserRole.FINANCE, UserRole.BURSAR |
| `GET` | `/finance/refunds/:id` | `findOneRefund` | `finance-refunds.controller.ts` | UserRole.ADMIN, UserRole.FINANCE, UserRole.BURSAR |
| `GET` | `/finance/reports/by-term` | `reportByTerm` | `finance-reports.controller.ts` | ...REPORT_ROLES |
| `GET` | `/finance/reports/export` | `exportReport` | `finance-reports.controller.ts` | ...REPORT_ROLES |
| `POST` | `/finance/payments/verify-receipt` | `verifyReceiptUniqueness` | `finance-student-finance.controller.ts` | UserRole.ADMIN, UserRole.BURSAR |
| `POST` | `/finance/payment-plans` | `createPaymentPlan` | `finance-student-finance.controller.ts` | UserRole.ADMIN, UserRole.BURSAR, UserRole.PARENT |
| `POST` | `/financial/payments` | `recordPayment` | `financial.controller.ts` | 'admin', 'bursar' |
| `GET` | `/financial/payments` | `findAllPayments` | `financial.controller.ts` | 'admin', 'bursar', 'principal' |
| `GET` | `/financial/payments/:id/receipt` | `getReceipt` | `financial.controller.ts` | 'admin', 'bursar', 'principal', 'parent' |

### Cross-spec API conventions (features/README.md, items 1 to 7)

Route paths in this file are relative to the global `/api/v1` prefix (`backend/src/app-setup.ts`). Effectful mutations carry the `Idempotency-Key` header (SECURITY_SPEC 1.5; the existing `IdempotencyInterceptor` also accepts the legacy `X-Idempotency-Key`) plus a body `intent_id`, both bound to `catalogue_operation_id`, actor/scope and semantic digest. An error code here that is not already in `DOMAIN.CATEGORY.SPECIFIC` form is a working label that feature 53 registers in that form in `backend/src/common/errors/error-codes.ts`; statuses come from `ERROR_STATUS_MAP` (no `206`, no `423`). An operation the active profile does not admit answers the single registered disabled-operation response before any domain read (today `503 RELEASE_AUTHORITY_UNAVAILABLE` from `ReleaseAdmissionGuard`; target `404 RELEASE.OPERATION.DISABLED`, and `503 RELEASE.AUTHORITY.UNAVAILABLE` only while the release authority is unavailable, decided O-53-4), and clients discriminate by `code`, never by HTTP status. Target lists are keyset-paginated, default 25 and at most 100 per page; an existing offset-paged route inventoried in this file is current state to migrate, not the target. Any rate limit named here is a provisional planning value applied as a per-route `@Throttle` override on the shared `PostgresThrottlerStorage` tiers (short 5 per 1 s, medium 30 per 10 s, long 120 per 60 s; SECURITY_SPEC 1.2), with counters shared across instances, fail-closed on counter-store failure, `429` with `Retry-After` and no existence leak, calibrated by LB-34.

## Screen Requirements

Portal only (MUI v7, same-origin `/api` BFF). Existing finance pages in this feature's declared D4 paths (live repo, read-only evidence) include `apps/portal/src/pages/finance/FinanceDashboard.tsx`, `FinanceInvoices.tsx`, `FinanceReports.tsx`, `FinanceMetricsCards.tsx`, `FinanceQuickActions.tsx`, `BankAccountsPage.tsx`, `BillingDashboard.tsx` and the fee, reminder and payment pages beside them; the provider payment pages (`AirtelMoneyPayments.tsx`, `AirtelPaymentsPage.tsx`) are out of this profile.

| View | Content | States |
|---|---|---|
| Record settlement | Payer, learner, school, method (cash or bank), reference in its own namespace, captured date, amount and currency, custody evidence, allocation proposal; confirmation shows exactly what will be posted; no provider wording | loading; validation; duplicate-reference conflict; error with request id; offline banner, nothing queued; denied |
| Corrections | Source, reason, evidence, preparer and approver steps, resulting linked entries | pending approval, approved, refused (headroom), conflict |
| Refunds (first-school list A through FR-029) | Source settlement with its remaining headroom shown as the server's value, exact amount and currency, reason, evidence, destination (`cash` or `bank`) and cash custody evidence, requester and distinct approver steps; an applied refund whose payout is unconfirmed never reads as "paid", and no withdraw or delete control exists | loading, empty, partial, error, offline banner (nothing queued), stale, denied, conflict (headroom or duplicate intent), success |
| Reports | As-of selector, currency groups, completeness banner, uncertain amounts (pending, disputed, indeterminate) separate from paid and unpaid | loading, empty, partial (never silent), stale |
| Exports | Snapshot summary, disclosure and recipient warning, download with expiry | generating, ready, expired, revoked |
| Aid, plans, collection (disabled in V1) | Separate screens for evidence, decision, award, appeal; plan states; reminder policy | per-state views, hardship paths |

Accessibility: WCAG 2.2 AA; money always shown with currency and exact formatting; status by text and icon; keyboard-complete forms for a cashier desk; low-literacy and shared-device alternatives are a payer-facing concern of Feature 19; English only in the first profile (OWNER-UX-001).

---

## Data Model Requirements

**Scope columns and delivery path (cross-spec conventions 8, 9 and 18).** Every tenant-scoped table this file proposes or changes (parent, child, fact, event, grant and projection tables alike) carries `tenant_id` and, when school-scoped, the ADR-006 leaf `organization_id`, with composite same-scope foreign keys, even where a row below lists only its distinguishing columns; a `NULL` `organization_id` is never a wildcard, and a table without `tenant_id` must name a proposed closed catalogue class with server-derived scope and independent review. A row below that omits these columns is a defect, not an exemption. Migrations go only through `supabase/migrations/` with RLS enabled; because no D2-D5 task in `PRODUCT_DEVELOPMENT_TASKS.json` declares `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` or `packages/**`, delivering any table, column or regenerated client here needs the catalogue-level GRAPH-TASKS rebind first (graph scope rejects undeclared paths; `new_paths` does not widen it).

Current state (`backend/prisma/schema.prisma`): `payments` carries `amount` Decimal(15,2), `payment_method`, `payment_reference` and `receipt_number` (one namespace each, unique per tenant), `status` default "completed", `currency` default "KES", nullable `organization_id`, a `phone_number`, a `metadata` JSON column and `deleted_at`; `PATCH /finance/payments/:id` accepts amount and status corrections in place. `invoices` stores `amount_paid` and `balance` as mutable columns, `status` string, `currency` default "KES", nullable `organization_id` and `deleted_at`. `refunds` stores `amount` Decimal(10,2) (a different precision from `payments`), `currency` default "USD", `status`, requested and approved user ids, and `DELETE /finance/refunds/:id` exists. There are `credit_notes`, `payment_plans`, `payment_installments`, `fee_reminder_rules` and `bank_transfer_requests` tables; aid, approval-policy, correction-link, snapshot and report-version tables do not exist.

Required target (migrations only; RLS on every table; `tenant_id` and `organization_id` (not null) on every row; reversible):

| Table | Key columns | Constraints |
|---|---|---|
| `ledger_settlements` | `id`, `tenant_id`, `organization_id`, `kind` (cash, bank), `reference_namespace`, `reference`, `payer_ref`, `captured_on`, `amount_minor` (bigint), `currency` (ISO 4217 alpha-3, canonical upper case at ingress, INV-MONEY-006), `custody_evidence_ref`, `intent_id` | unique (tenant_id, kind, reference); no provider columns; append-only, no UPDATE or DELETE grant |
| `ledger_allocations` (owned and migrated by feature 19, BPA-FINANCE-COLLECTION; restated here for correction headroom) | `id`, `tenant_id`, `organization_id`, `settlement_id`, `obligation_id`, `amount_minor`, `currency` | currencies must match; sum of allocations <= settlement amount (deferred constraint trigger) |
| `ledger_adjustments` (owned and migrated by feature 19, BPA-FINANCE-COLLECTION; restated here for the refund fact) | `id`, `tenant_id`, `organization_id`, `kind` (`credit`/`waiver`/`refund`/`reversal`), `origin`, `settlement_id`, `obligation_id`, `amount`, `currency`, `status`, `reason`, `evidence_ref`, `headroom_ref`, `unwind_plan`, `requested_by`, `approved_by`, `destination_kind`, `destination_ref` | `kind = 'refund'` targets exactly one settlement; append-only with the single `requested -> applied \| rejected` decision; `approved_by <> requested_by`; the deferred headroom trigger counts refunds and reversals against one settlement; the additive FR-029 migration adds `destination_kind` (`cash`/`bank` in V1) and `destination_ref`, requires a destination for every `kind = 'refund'` row, and freezes both on the committed fact (schema gap D-8) |
| `ledger_corrections` | `id`, `tenant_id`, `source_kind`, `source_id`, `prior_correction_id`, `reason`, `prepared_by`, `approved_by`, `entries` | prepared_by <> approved_by; balanced entries CHECK; links preserve the source |
| `ledger_headroom` (view or table) | derived remaining value per source | maintained transactionally; compare-and-set |
| `finance_report_versions` / `finance_exports` | `as_of`, `source_version`, `cohort_digest`, `currency_groups`, `export_ref`, `expires_at` | export references a stable snapshot |
| `finance_approval_policies` | `version`, `currency`, `thresholds`, `effective_from` | none -> no auto-approval |
| `collection_policies`, `payment_plans`, `payment_plan_events` | explicit proposal, agreement, instalment, renegotiation events | silence never accepts; events append-only |
| `aid_policies`, `aid_applications`, `aid_decisions`, `aid_credits`, `aid_appeals` | separate states with reviewer and conflict references | decision by a human; credit references a ledger fact |

Migration backfills `ledger_settlements` and allocations from `payments`, linking each to its obligation; rows lacking a resolvable school, currency or provenance are quarantined, never defaulted to "KES" or tenant-wide. Existing `balance` and `amount_paid` become derived projections (computed from the ledger) before the stored columns are contracted. No generated Supabase types or client files are hand-edited. Decimal money serialises as a JSON string; the target uses integer minor units with an explicit currency. The minor-unit exponent comes from one server-owned ISO 4217 table (for example KES and USD 2, UGX and RWF 0, a 3-decimal currency 3), never from a hard-coded `100`; every API row that carries `amount_minor` also carries `currency` and the exponent or a decimal string so a client never guesses the unit (INV-MONEY-009), and the backfill from `Decimal(15,2)`/`Decimal(10,2)` columns rejects into quarantine any value that is not exactly representable in the currency's exponent instead of rounding it.

---

## Security, Privacy & Offline

**PII and data classes:** payer name, phone and bank references are personal and financial data; evidence of custody and receipts may carry identifiers; aid evidence (income, disability, bereavement) is special-category adjacent and restricted to the minimum reviewer audience through one-purpose file access; bank account numbers are not collected in V1 (profile section 5) and never in logs.

**Audit events:** `finance.settlement.recorded|refused`, `finance.allocation.created`, `finance.correction.prepared|approved|refused`, `finance.refund.requested|applied|rejected`, `finance.report.viewed` (scope only), `finance.export.generated|downloaded|revoked`, `finance.policy.changed`, `finance.plan.proposed|accepted|renegotiated`, `aid.*`, `finance.access.denied` (identifier-free).

**Threats specific to this feature:** double posting through replay or concurrent submission, reference reuse across cash and bank namespaces, over-allocation and headroom races, in-place editing of settled rows, mutable-balance drift, partial or truncated report totals, IDOR across schools and payers, export disclosure beyond purpose, threshold evasion by request splitting, silent plan acceptance, debt used to deny education, and model or disability used to decide aid.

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
- **Scale (planning, profile section 9):** up to 1,500 learners and a small number of settlements per learner per term; report projections and exports must be computed over the complete cohort in bounded, resumable chunks with a stable as-of snapshot; no unbounded query and no silent cap.
- **Exactness:** all arithmetic is exact decimal or integer minor units; rounding rules come from the school's written policy and are versioned; no binary floating point anywhere in the money path.
- **Concurrency:** headroom is compared and updated atomically (row lock or compare-and-set); settlement references are unique per namespace; verified under parallel load in D5.
- **Availability and RPO/RTO:** an acknowledged settlement is durable; the paper receipt book remains the fallback during outages (OPEN runbook); platform backup targets apply (LB-32). Platform RPO/RTO are evidence-gated (OWNER-OPS-001-TARGETS): no RPO or RTO figure is stated until 7 green backup nights and one real-artifact restore on the production project exist; afterwards RTO 4 h / RPO 24 h are targets claimable only while the backup heartbeat is green (no more than 26 h since the last success), the latest real-artifact restore receipt is no more than 35 days old and the school keeps paper registers and receipt books, and the RTO is replaced by the measured staging-drill value plus 50 percent.
- **Localisation:** English only in the first profile; one currency with exact minor units; dates in the school timezone and calendar; names and references in any script; amounts formatted by locale but stored as exact values.
- **Data retention:** financial facts follow the finance retention class that counsel sets (LB-08, OPEN); immutable history is retained through rights handling (corrections append, they do not delete).

---

## Observability & Operations

Every operation emits a redacted structured log line (operation id, request id, tenant and school as opaque ids, outcome class, latency; never request bodies, credentials, tokens or personal data), a counter and latency histogram by outcome, and an audit fact for protected mutations (BP-AUDIT-WRITE-001). Authorization denials are counted and logged without protected identifiers or payloads. Production signals follow BP-GLOBAL-AC-011: user-outcome success, failures, latency, traffic, saturation, queue and reconciliation age, and denials, without high-cardinality or personal-data labels. The alert owner is decided (the platform owner as solo on-call in school hours, OWNER-OPS-001-ONCALL) and alerts route through the OPS-ALERTING-001 provider; numeric alert thresholds and runbooks are profile evidence (LB-26) that stay OPEN until the owner sets them, and any recommended default in this file is a planning value; product analytics and session replay stay off for the first school (LB-26).

Feature-specific signals: counters for `finance.settlement.recorded|refused` by reason class (duplicate_reference, currency_mismatch, scope_mismatch, over_allocation), `finance.correction.approved|refused`, `finance.refund.requested|applied|rejected|refused` by reason class (headroom, same_actor, currency_mismatch, destination_missing), `finance.export.generated`, and a reconciliation-age gauge for unallocated settled value; the user-outcome signal is time from receipt of money to a recorded, allocated settlement. A non-zero count of any settled-row in-place edit is an invariant alarm (must be zero), as is any report/export total that fails to reconcile to its snapshot. Thresholds, on-call and runbooks are OPEN (OWNER-OPS-001). Runbook entries: reverse a mistaken settlement by an appended correction, resolve a duplicate-reference refusal, reconcile an unallocated balance, revoke an export capability, and the paper-receipt fallback. Support tooling: audit search by settlement, correction or export id; no tool edits a ledger row.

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
| Duplicate or replayed settlement submission | Unique reference per namespace and `intent_id` match | Original result returned; clear message that it was already recorded | `ZERO_OR_ONE`; replay never creates a second settlement or alters the first | None; compare with the original receipt |
| Two corrections compete for the last headroom | Headroom compare-and-set fails for the second | Second preparer sees a headroom conflict with the current remaining value | At most one valid effect; the loser is audited as refused | Re-prepare against the new remaining value |
| A refund exceeds one settlement's remaining headroom across refunds and reversals | The deferred headroom constraint trigger and the request's compare-and-set both refuse | Requester or approver sees a headroom conflict with the server's remaining value | At most one valid effect; the excess is never clamped, capped or discarded, and the loser is audited as refused | Request against the new remaining value |
| A refund is decided by the actor who requested it, or a delete is attempted | Distinct-actor check plus the `ledger_adjustments` append-only and one-decision trigger | Same-actor refusal; the delete answers the registered disabled response | No state change; the fact keeps its single decision | Assign a different approver; reject instead of deleting |
| A refund names a provider-settled capture with no provider refund operation admitted | Settlement origin/state check and the provider refund admission lookup | Refused before any ledger fact; the message names the source kind | No ledger row and no provider request | Refund the manual settlement only, or wait for provider admission (OQ-1) |
| Lost response after commit | Client timeout; status lookup by `intent_id` | Settlement shown as recorded | Reconcile by `intent_id`; no second posting | Read the committed record; print the receipt from it |
| Export requested while data changes | Snapshot version captured at request time | Export states its as-of version | Export reads only the snapshot; later changes appear in a new export | Generate a new export |
| Relationship revoked while a download capability is live | New issuance revalidates relationship | New downloads denied; existing capability bounded by its declared expiry | No claim of immediate recall of disclosed bytes | Let the capability expire; revoke further issuance |
| Audit write fails during a settlement | Atomic transaction failure | Settlement refused with a retryable error | No ledger row without its audit row | Retry the same intent |
| Approver unavailable for a correction | Correction stays pending | Pending state visible to the preparer | No automatic approval from absence of policy or time | Assign another authorized approver |

---

## Rollout, Migration & Feature Flags

Release-profile gating comes first: a requirement not named by an approved profile has no reachable success path (BP-RELEASE-AC-001), so this feature ships dark. Nothing is activated by deploying code; activation is the ADR-007 runtime envelope plus the owner's trust decisions (TRUST-R1 by 2026-10-30, TRUST-R2 by 2026-11-16, PROFILE-R1 by 2026-11-06), and no live Supabase action happens before development and testing are complete (owner policy 2026-09-29). Schema changes follow expand/contract: add nullable or new tables and backfill first, dual-read behind the flag, switch reads, then contract in a later release; every migration has a rehearsed rollback or forward-recovery path (BP-GLOBAL-AC-010). A kill switch disables the feature's routes server-side and leaves data intact.

Order: (1) add the ledger tables empty with RLS and `tenant_id`/`organization_id`; (2) backfill settlements and allocations from `payments` (and `payment_installments`), refunds into corrections, linking each to its obligation; quarantine rows missing school, currency or provenance; (3) make `balance` and `amount_paid` derived projections computed from the ledger and compare them with the stored columns in a non-production environment; (4) switch manual recording to the settlement endpoint and make `PATCH /finance/payments/:id` amount edits answer a disabled response (status corrections become appended corrections); (5) report projections and exports on the snapshot model; (6) contract: drop stored balance columns and in-place edit paths in a later release. Before step (4) completes, every legacy money writer named in FR-028 is either re-pointed to the ledger service or answers the disabled response, proved by a route-inventory test that enumerates finance controllers and fails on any money-writing handler not on the allowlist. Flags: `finance.ledger`, `finance.corrections`, `finance.refunds`, `finance.reports`, each default off; aid, plans, collection actions and accounting export have no activation in the first profile. Kill switch answers the standard disabled response and leaves data intact; the paper receipt book is the operating fallback. Rollback: steps 1-3 additive; step 4 reversible by flag while legacy columns remain written. First-school note: row 38, 40 and 42 enablement waits for PROFILE-R1 and the school's fee schedule and roles (LB-07-FINANCE, 2026-11-13); row 100 (`BP-PAYMENT-REFUND-001`) is proposed list A by the owner decision of 2026-11-25 and additionally waits for the profile revision and the `BP_GLOBAL_AC_005` disposition.

---

## Dependencies, Risks & Open Questions

**Upstream:** [Feature 19 — Finance collection](feature-19-finance-collection.md) (fee version, obligations, allocation, provider settlement), [Feature 21 — Identity relationships](feature-21-identity-relationships.md) (payer/sponsor relationships, delegation), OWNER-FINANCE-001 (LB-07-FINANCE), OWNER-GRANT-001 (finance preparer and approver roles), OWNER-EXPORT-001, BP-EXPORT-001 (BPB-API-COHORT-EXPORT), BP-AUDIT-ATOMICITY-001. **Downstream:** library fines ([Feature 23](feature-23-library.md)) use the same ledger; reporting; reconciliation.

| Risk | Mitigation |
|---|---|
| Stored `balance` and `amount_paid` drift from the payments and are mistaken for truth | Derive from the ledger; compare in staging; contract later |
| `PATCH /finance/payments/:id` edits settled rows in place | Disable amount edits; corrections append; static check |
| One reference namespace for cash and bank, and unique per tenant | Separate namespaces per kind with their own uniqueness |
| Mixed precision and hard-coded currency defaults across tables | Integer minor units plus mandatory currency; quarantine unresolved rows |
| Cashier-desk outages create paper-only periods | Documented paper fallback and reconciliation runbook (OPEN) |
| Delegated finance decisions are not owner-approved | Treated as proposals; receipts tracked below |

| Open question | Owner | Due |
|---|---|---|
| The school's fee schedule, accepted methods and the roles that prepare, approve and reverse | School via owner (LB-07-FINANCE) | 2026-11-13 |
| Owner approval of OWNER-FINANCE-001 (currently a delegated decision) and of rows 38, 40, 42 | Owner | PROFILE-R1 2026-11-06 |
| Cash custody, till and deposit reconciliation, two-person control and receipt policy (owner/profile decisions per Blueprint 9.3) | School via owner | 2026-11-13 |
| Finance retention period and tax position (BrightPath computes none) | Counsel via LB-08 | PROFILE-R1 2026-11-06 |
| Whether any aid, plan, collection or accounting export row ever enters a profile | Owner | Before any post-launch finance row |
| The reviewed profile revision and register cell for `BP-PAYMENT-REFUND-001`, the additive destination-column migration, and whether a provider refund operation is ever admitted (OQ-1) | Owner, with the LB-06 review | Before FR-029 is admitted |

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
- **O-18-2** (OWNER-ONLY). Owner approval of OWNER-FINANCE-001 and rows 38, 40, 42; and of OWNER-IDENTITY-001, OWNER-INVITE-001, OWNER-GRANT-001 (18, 21). **Decided value:** The decisions are made (delegated record); the owner's signature on the R1 receipt binds them. Due with R1. Stays open, owner-only.
- **O-18-5** (DECIDED). Whether any aid, plan, collection or accounting export row enters a profile; refund/credit/waiver/discount rows. **Decided value:** None in release 1; such events go through BP-FIN-CORRECTION-001 with a reason and a different approver, or stay on paper. **Superseded for refunds only by the owner decision of 2026-11-25 below:** refunds enter release 1 as the ledger refund operation (FR-029); credits, waivers and discounts keep this value.
- **O-18-6** (DECIDED). Cashier-desk outage paper fallback and reconciliation runbook (marked OPEN). **Decided value:** Required: the LB-35 runbook includes a cashier-desk outage procedure (school receipt book continues; the school's paper receipt number is recorded later as the settlement reference; duplicates refused; reconciliation by the finance approver within the next school day).
- **O-81-3** (DECIDED-PENDING-EVIDENCE). Are RTO 4 h / RPO 24 h approved? **Decided value:** Evidence-gated targets only: no RPO or RTO statement until 7 green backup nights and one real-artifact restore on the production project; then claimable only while the heartbeat is green (<= 26 h) and the restore receipt is <= 35 days old with paper dual-running; RTO replaced by the measured drill value plus 50 percent. Evidence that changes it: the 7 nights and the restore receipt (earliest about 2026-12-01).
- **OWNER-ONLY-ACTIONS** (OWNER-ONLY). Owner-only actions these decisions depend on (not decidable by an agent). **Decided value:** Money, contracts, counsel, secrets, merges, GitHub billing, naming the school and per-change GE approvals stay the owner's acts, with the dates in the record (first: off-site dump copy by 2026-10-10 21:17 CDT; country by 2026-10-16; legal identity by 2026-10-23; TRUST-R1 by 2026-10-30). Stays open, owner-only.

### Decisions applied 2026-11-25

On 2026-11-25 the owner decided "Build ledger refunds now": refunds are IN the first-school profile, delivered as one ledger refund operation (`BP-PAYMENT-REFUND-001`, FR-029). That decision supersedes OWNER-FINANCE-001's "refund, credit, waiver and discount rows stay disabled" clause for refunds only and moves `BP-PAYMENT-REFUND-001` out of FIRST_SCHOOL_PORTAL_V1 list B; it does not touch credits, waivers or discounts. Recording the decision in `docs/product/owner-decisions/`, dispositioning the register's `BP_GLOBAL_AC_005` cell for row 100 and revising the profile are owner/reviewer acts that remain outstanding, so this section records intent and target behaviour, not admission.

The following CTO defaults are encoded as this spec's binding interim reading. Each is marked CTO-DEFAULT-2026-11-25 in the text it governs, and the owner may override any of them by a later decision.

- **CTO-DEFAULT-2026-11-25 (provider refund route).** `POST /payments/stripe/refund` answers the standard disabled response until a provider refund operation is admitted; FR-028 permits "delegate ... or answer the standard disabled response", and delegation is impossible while no provider refund admission exists (OQ-1). The other six refund routes are handled by the next two items.
- **CTO-DEFAULT-2026-11-25 (no withdraw state).** A refund's lifecycle is exactly `requested -> applied | rejected`; there is no requester withdraw or cancel state, `DELETE /finance/refunds/:id` answers the standard disabled response, and an unwanted request is rejected by the second actor. The delegated routes are therefore five (request, full, approve, reject, process) and the disabled routes two (delete, Stripe refund).
- **CTO-DEFAULT-2026-11-25 (no amount threshold).** No refund amount threshold exists or may be invented: every refund needs a distinct approver whatever its amount, per FR-024 and BLUEPRINT 9.5 ("There is no Blueprint auto-approval threshold"), and split-request aggregation stays unavailable until BP-FINANCE-APPROVAL-POLICY-001 is admitted.
- **CTO-DEFAULT-2026-11-25 (destination set).** V1 refund destinations are the closed set `cash | bank`, each with required custody evidence; `provider_account` and `credit_note` stay out until a provider admission or a production-reachable credit redemption path exists (INV-MONEY-014). `ledger_adjustments` has no destination column today (schema gap D-8), so one additive migration adds `destination_kind` and `destination_ref`.
- **CTO-DEFAULT-2026-11-25 (legacy refunds table).** The legacy `refunds` table becomes read-only history; its live rows keep counting against settlement headroom, nothing is backfilled or converted, and no refund row is deleted.

---

## Testing Strategy & Quality Gates

Every executable anchor of this feature is a Jest case in the backend. The acceptance criteria are server-boundary invariants (scope refusal, idempotency, concurrency, append-only history, no automatic consequence), and under CLAUDE.md rule 8 and ADR-006 client guards and screens are presentation controls only, so NestJS is the authoritative surface that must prove them; the graph also declares no `.test.tsx`, Playwright or Flutter test path for these tasks. A portal state or accessibility anchor would need a UI-provable criterion plus a Vitest file under `new_paths` in `features/anchors/<FEATURE-ID>.json`; none is invented here, and the screen states in the Screen Requirements section are verified by the accessibility checks below and the D4/D5 review rather than by an anchor. Pyramid and ownership by graph task:

| Layer | Graph task | What it proves | Anchor files (count of cases) |
|---|---|---|---|
| Specification trace | PRODUCT-D1-BPA-FINANCE-ADJUSTMENTS | every requirement and AC of this file is traceable to PRODUCT_SPEC (SPEC-CASE requirement-trace) | `requirement-trace` (36) |
| Unit: policy helper | PRODUCT-D2-BPA-FINANCE-ADJUSTMENTS | the nonactivating, versioned policy-input and target-contract boundary behaves per the AC without enabling any operation | `backend/src/common/graph-finance-adjustments-policy-helper.spec.ts` (36) |
| Unit and contract: server trust/data primitives | PRODUCT-D3-BPA-FINANCE-ADJUSTMENTS | DTO validation, explicit tenant/school/resource predicates, idempotency and OpenAPI contract of the server primitives | `backend/src/finance/credit-note-redemption.controller.spec.ts` (2); `backend/src/finance/delayed-provider-settlement-headroom.spec.ts` (1); `backend/src/finance/dto/create-payment-plan.dto.spec.ts` (1); `backend/src/finance/dto/finance-report-export-query.dto.spec.ts` (3); `backend/src/finance/finance-analytics.controller.spec.ts` (5); `backend/src/finance/finance-fee-reminders.controller.spec.ts` (1); and 7 more files |
| Integration: joined journey | PRODUCT-D4-BPA-FINANCE-ADJUSTMENTS | primitives compose into the admitted portal journeys with the right states and no direct provider access | `backend/src/finance/captured-cash-quarantine.helper.spec.ts` (1); `backend/src/finance/credit-overcredit-guard.spec.ts` (2); `backend/src/finance/fee-structures.service.spec.ts` (2); `backend/src/finance/finance-analytics.service.spec.ts` (5); `backend/src/finance/finance-fee-reminder-trigger.service.spec.ts` (1); `backend/src/finance/finance-report-workbook.helper.spec.ts` (1); and 7 more files |
| Acceptance, adverse and mutation | PRODUCT-D5-BPA-FINANCE-ADJUSTMENTS | the AC holds in the target environment, adverse cases are refused, and each controlling check fails when mutated | `backend/src/common/graph-finance-adjustments-acceptance.spec.ts` (36) |

Gates that must pass before any anchor is claimed (CLAUDE.md verification battery; no result is claimed by this spec):
- Backend authoritative run: verify `docker info` first (a dead daemon gives a false green), then `node scripts/canonical-backend-verification.mjs run` and, immediately before reporting, `node scripts/canonical-backend-verification.mjs check`; coverage gate 99/99/99/81 (lines/statements/functions/branches).
- Fast mirror `bash scripts/ci-local-gates.sh`, including the `tsc` gate (ts-jest is transpile-only, so type errors do not fail unit tests), lint, the god-file caps and the semgrep invariants ratchet (`bash scripts/semgrep-invariants-ratchet.sh`; the finding count may never exceed `.semgrep-baseline`).
- OpenAPI freshness: `cd backend && npm run swagger:export`; the `openapi-freshness` gate fails a PR that changes controllers or DTOs without the regenerated `backend/openapi.json`; the TypeScript and Dart projections are regenerated only by the pinned scripts.
- Portal pages touched by D4: `pnpm --filter @brightpath/portal test` (Vitest), MUI only, no direct Supabase business-data calls.
- Mutation proof for every controlling check (BP-GLOBAL-AC-012): revert the guard, watch the anchor fail, restore, watch it pass; the receipt is retained with the anchor, and no skip, mask or implementation-authored assertion is sole proof.
- Real database: migrations and RLS are exercised against a disposable PostgreSQL through the canonical runner, with the non-bypassing role used for RLS negatives and the service role used to prove the backend adds its own predicates; where the runner cannot supply it the item stays OPEN rather than being mocked.
- Load, device and network budgets: profile evidence (UX_SPEC section 9), OPEN until measured; Flutter and device tests are not applicable to the first-school profile.

Feature-specific cases D3 to D5 must contain, using the finance evidence matrix of BLUEPRINT.md 9.9 (each with a real red/green mutation): (1) exact decimal rounding and a multi-currency refusal; (2) duplicate and concurrent settlement submission with one reference, and cash/bank namespace collision; (3) stale obligation, wrong school/payer/learner/currency, missing provenance before posting, and replay with altered provenance; (4) over-, under- and unallocated value; (5) refund, credit and reversal races on one settled source and provider-refund timeout staying indeterminate; (6) correction on a stale base and lost response; (7) paged view versus export agreement by currency under concurrent change, partial paging and capped traversal (never called complete); (8) payer and sponsor IDOR across sibling schools and post-revocation capability issuance; (9) threshold-splitting and absent-policy refusals; (10) no-risk-score and no-access-denial on non-payment; (11) silent plan acceptance and missed-instalment review; (12) aid: sensitive-evidence-no-award, model/disability-never-decides, conflicted reviewer, credit-not-payment. (13) refund above one settlement's headroom across refunds and reversals, same-actor decision, foreign currency, non-conclusive or provider-settled source, missing destination or cash custody evidence, delete refused, and `process` without an already-applied ledger outcome. Load: report and export at planning scale in bounded chunks; no latency figure asserted (OPEN).

---

## DevSecOps & Supply Chain

STRIDE per operation family (mitigations name the control that the anchors prove):

| Operation family | Spoofing | Tampering | Repudiation | Information disclosure | Denial of service | Elevation of privilege |
|---|---|---|---|---|---|---|
| Manual settlement | Cashier identity from the verified session; payer text is data, not identity | Append-only ledger rows; unique reference per namespace; provenance required before posting | Atomic audit with intent id and ledger identity | Minimal payer data; no bank account numbers; receipts generated only from committed rows | Throttled; bounded batch size | Preparer cannot approve; recording confers no allocation, refund or provider authority |
| Corrections and headroom | Preparer and approver are distinct verified principals | Headroom compare-and-set; balanced entries CHECK; links preserve sources | Every prepare, approve and refusal audited | Approver sees only the source facts needed | Pending corrections bounded per source | Absent threshold policy never auto-approves; splitting cannot bypass separation |
| Ledger refund | Requester and decider are distinct verified principals; the payout custody evidence names who paid out | Append-only `ledger_adjustments` fact with one decision transition; the headroom trigger counts refunds and reversals | Atomic `finance.refund.requested\|applied\|rejected` audit with the intent id | Only the source settlement and its server-computed headroom are shown; no bank account numbers | Throttled; pending refunds are bounded by the source's remaining headroom | `finance.refund.request` cannot decide; no threshold, role label or absent policy waives separation; a provider-settled capture needs the provider admission |
| Reports and exports | Viewer scope from live relationships and capabilities | Reports derived from a snapshot; export bound to snapshot version | Export generation, download and revocation audited | Minimised learner identity; no unauthorized counts; short-lived one-purpose byte capability | Chunked bounded generation; completeness flag | Finance, owner or sponsor is never blanket permission; sibling-school history denied |
| Collection controls and plans | Payer identity verified; agreement is an explicit act | Plan events append-only | All plan and collection transitions audited | Private terms not shown to academic, counselling or conduct roles | Reminder volume bounded by policy | Debt state never gates education or health access |
| Aid | Reviewer and applicant verified; conflict checks | Separate states; decision by a human | Reasoned decisions audited | Sensitive evidence through one-purpose file access to a minimum audience | Application rate limits | No model, grade, income or disability value decides; sponsor cannot read family details |

OWASP API Security Top 10 (2023) mapping: API1 broken object-level authorization and API5 broken function-level authorization are answered by the explicit tenant/school/resource predicate plus capability per operation and the uniform not-found; API2 broken authentication by the ADR-005 BFF session (opaque HttpOnly cookie, CSRF contract, no provider token in browser JavaScript); API3 broken object property-level authorization by per-partition response allowlists and DTO whitelisting; API4 unrestricted resource consumption by pagination (max 100), bounded payloads and per-route throttling (limits are provisional until LB-34); API6 unrestricted access to sensitive business flows by idempotent, reviewed workflows; API7 SSRF is not applicable (no server-side fetch of caller URLs in this feature); API8 security misconfiguration by Helmet and the SECURITY_SPEC header policy; API9 improper inventory management by OpenAPI as the single operation inventory and release-profile discovery (LB-12); API10 unsafe consumption of APIs by treating any provider data as untrusted and unverified until reconciled.

Tooling and supply chain: the semgrep rules live in `.claude/semgrep/brightpath-invariants.yml` and run as a ratchet; new invariants for this feature are added there, never as one-off scripts. Secrets are never in code, fixtures or logs; provider credentials stay in custody outside this feature and rotate through the provider-custody process. This feature introduces no new third-party dependency by design; if D3 needs one, record licence, maintenance status, known CVEs and a pinned lockfile entry first, and regenerate the SBOM (once feature 80, BPB-SECURITY-KEYS-SUPPLY-CHAIN, delivers the SBOM generator; none exists in `scripts/` or `.github/workflows/` today, only `scripts/check-production-licenses.mjs`). Service roles are least-privilege: the backend `service_role` is used only through the Prisma service with explicit predicates, and no client receives a service key. A signed-release impact exists only through ADR-007: this feature adds catalogue operations that stay unlisted until the owner's trust decisions.

Dependencies: none new; no money library is introduced unless D3 records licence, maintenance and CVE posture first and uses it only for exact decimal. Semgrep rules to add under `.claude/semgrep/brightpath-invariants.yml`: fail any `Number`/float arithmetic on money values, any UPDATE or DELETE of settlement or correction rows, any currency default literal, any `deleted_at` use on ledger tables, any cash/bank reference lookup outside the namespaced unique key, and any import of a payment-provider client in the manual settlement module. Secrets: none handled; provider credentials are out of scope (Feature 19 and provider custody).

---

## Code Quality & Consistency

Layering is controller -> service -> helper: controllers validate DTOs and delegate (cap 150 lines), services orchestrate (cap 200 lines), and scope predicates, transitions and policy rules live in extracted `-helper.ts` / `-guard.ts` files (uncapped); portal sources stay under 300 lines per file by extracting components and hooks. The god-files guard denies growing an over-limit file, so plan edits under the caps. Errors use the registered error envelope and codes (BP-ERROR-CONTRACT-001); ids follow BP-IDENTIFIER-CONTRACT-001. Never hand-edit generated files (`apps/portal/src/integrations/supabase/types.ts`, `client.ts`, `supabase/config.toml`, generated OpenAPI clients); regenerate through the pinned scripts and review the whole diff. Naming follows the existing module conventions (`<module>.controller.ts`, `<module>-<concern>.helper.ts`, DTOs under `dto/` with `*.dto.spec.ts`).

Existing modules to reuse and extend (from the D3 write paths): `backend/src/billing`, `backend/src/billing/dto`, `backend/src/finance`, `backend/src/finance/dto`, `backend/src/financial`. Reuse `common/organization-scope.helper`, `common/keyset-pagination.helper` and `common/tenant-timezone.util` rather than re-implementing scope, paging or timezone logic.

Concrete reuse: keep the exactness helpers (`exact-decimal.helper.ts`, `IsExactMoney`), `captured-cash-quarantine.helper.ts`, `credit-overcredit-guard.ts`, `bank-transfer-idempotency.helper.ts` and the finance scope helpers as patterns; add `ledger-settlement.helper.ts`, `ledger-headroom.helper.ts`, `ledger-correction.helper.ts` and `finance-report-snapshot.helper.ts` instead of growing the existing 552-file finance module controllers and services in place. Retire `updatePayment` amount edits; keep status corrections as appended corrections. Portal finance pages must be split below 300 lines per file as they change. Money is returned as exact decimal strings with a currency code and never as a JavaScript number.

---

## UX Content, Design System & Accessibility

Web uses MUI v7 only (`sx` or `styled()`, no Tailwind in new code) with the portal theme tokens; native Material 3 is not in scope for the first-school profile. Information architecture follows ROUTE_CLASSIFICATION.md (admin workflows under `/portal/*`); navigation and discovery show only operations the active release profile lists, and a deep link to a disabled operation is denied by the server. Copy is plain language: every error says what happened and what to do next, never blames the user and never exposes internal ids or provider text (UX_SPEC). Required screen states for every view: loading, empty, partial, error, offline, stale, denied, conflict, success. Localisation and RTL readiness: strings externalised, no concatenated sentences, plural and gender formatting through the message system, long and multi-part names and non-Latin scripts supported, dates and numbers formatted by locale in the school timezone; the first profile ships English only (OWNER-UX-001). Responsive and low-bandwidth: usable at phone width on a current low-end Android in Chrome, no unbounded lists or images, skeletons instead of spinners that hide layout, and no feature depends on a service worker.

Accessibility checks (WCAG 2.2 AA, BP-GLOBAL-AC-008) and how they are tested: keyboard-only completion of each journey (Vitest plus manual script), accessible names, roles and live regions for status and conflict messages (testing-library queries by role), colour contrast of tokens (design token check), target size at least 48 x 48 CSS px on web and 48 dp on native (UX_SPEC section 7; the WCAG 2.2 24 x 24 px floor only as a recorded exception), focus order and focus return for dialogs, reduced motion, screen-reader pass on the primary journeys (NVDA with Chrome) recorded as profile evidence, and error identification in text rather than colour alone.

Copy examples: duplicate "This payment reference was already recorded on 3 March. Nothing was added."; confirmation "You are recording {currency} {amount} received in cash from {payer} for {learner}. This cannot be edited later; you can add a correction."; headroom conflict "Only {currency} {amount} can still be corrected on this payment."; report "Showing all 482 records as of 4 March 09:00 (complete)." and for partial data "Some records could not be included. This total is not complete." Currency is always shown with the amount; debt screens never use language implying a child is penalised.

---

## Compliance & Data Governance

Governing decisions are LB-08 (legal and privacy matrix, retention, lawful basis, rights handling) and the planning default of a standalone, staff-only, English-medium day school whose country is the owner's one outstanding fact (LB-04-FACTS). No legal period, lawful basis or cross-border conclusion is asserted here; each is a planning value for counsel. The platform principles that apply to every data class below: minimise at collection, bind to a purpose, redact from telemetry, encrypt as required, retain and delete under the approved data-class policy, and keep an audit trail of protected mutations (BP-GLOBAL-AC-007).

| Data class | Treatment |
|---|---|
| Payer name, phone and payment reference | Financial and personal data; minimised; visible to authorized finance roles and the payer for their own obligations |
| Settlement, allocation and correction ledger | Financial record retained as immutable history under the finance retention class (LB-08, OPEN) |
| Aid evidence and decisions | Special-category adjacent; one-purpose access; minimum reviewer audience; separate retention |
| Payment-plan terms | Private finance data; not exposed to academic, counselling or conduct roles |
| Exports and report snapshots | Derived data with disclosure records; short-lived capabilities |
| Audit facts | Opaque ids and operation names |

Lawful basis and consent: school-as-controller for fee administration; payer contact for reminders needs consent or another basis where applicable and approved collection policy (BLUEPRINT.md 9.8). BrightPath computes no tax and gives no accounting or legal judgment. Retention and deletion: financial history is retained; rights handling appends corrections and reconciles copies (BLUEPRINT.md 17.12). Subject access and export: manual through the school in V1. Cross-border: hosting region OPEN (J-C06, LB-04-FACTS). Processor obligations: Vercel and Supabase under counsel's agreement; no payment processor in the first profile.

---

## Documentation & Support

API documentation is the generated OpenAPI/Swagger from DTO and decorator metadata (`backend/openapi.json`); every new endpoint carries summary, DTO schemas, error responses and an example. Docs to update in the same change as the code: `docs/architecture/ROUTE_CLASSIFICATION.md` for new portal routes, `docs/architecture/RBAC.md` for the capability additions, `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv` only through the governed graph process, and the living reference for the feature. Release notes name the profile row and state plainly whether the operation is enabled. Training material and support routes are written only for operations the active profile enables; for the first school, nothing in this feature is enabled, so no end-user guide ships with it.

When enabled: a cashier guide (record, confirm, correct), a finance approver guide, a reconciliation runbook and the paper-receipt fallback procedure; `docs/architecture/RBAC.md` records the finance capabilities and separation of duties. Until enabled, no end-user guide ships.

---

## Blueprint Reconciliation

Normative spans: BLUEPRINT.md 2.1 (versioned mutable state; append-only financial history), 2.7 (exact-money aggregates are distinct), chapter 9 preface (no finance operation is product-approved or profile-enabled; parents are non-activatable; manual settlement is PENDING_OWNER_DECISION), 9.1 (separate immutable facts; derived as-of projections; settled rows never edited), 9.2 (corrections create credit or superseding versions), 9.3 (manual settlement), 9.5 (adjustments, refund and headroom; no auto-approval threshold), 9.6 (aid candidate), 9.7 (statements, receipts, reporting; accounting output is a separate candidate), 9.8 (collection policy and payer support candidates), 9.9 (acceptance evidence), 12.5 (manual evidence never impersonates provider success), 17.6 (finance and provider effects), 17.12 (correction and deletion).

**Resolved points**
- Blueprint chapter 9 says no finance operation is profile-enabled and manual settlement awaits an owner decision, while FIRST_SCHOOL_PORTAL_V1 proposes rows 38, 40 and 42 as ENABLED. Resolved: the Blueprint sentence describes the state at its writing; the profile is a later, still unapproved proposal and OWNER-FINANCE-001 is a delegated decision awaiting owner receipts. This spec stays Draft, and the two documents are not in conflict about the safety rules, only about timing. The rows remain OPEN until PROFILE-R1 (decision ids below).
- Blueprint 9.5 has no auto-approval threshold and 9.3 leaves cash custody and receipt policy to the owner; OWNER-FINANCE-001 supplies only structural defaults (no cheques at receipt, no tax, no discounts) and leaves school values to the school. Consistent.
- OWNER-FINANCE-001 routes any refund, credit, waiver or discount through `BP-FIN-CORRECTION-001`, while PRODUCT_SPEC treats refund, credit and waiver as their own requirements (Feature 19). Resolved: in the first profile those rows stay disabled and the correction row is the only path; in later profiles the dedicated rows apply.
- Blueprint 9.6 keeps aid disabled until country, institution and programme policy exists; the profile lists all five aid rows under C. Consistent.

**Contradictions between the live code and the Blueprint spans**
- `invoices.balance` and `amount_paid` are stored mutable columns; 9.1 forbids a mutable balance as truth.
- `PATCH /finance/payments/:id` edits amount and status in place and `payments` and `invoices` have `deleted_at`; 9.1 says settled rows are never edited or deleted.
- `payments` has one reference space for cash and bank and no provenance columns; 9.3 requires separate namespaces and custody/evidence provenance.
- Currency defaults of "KES" (payments, invoices) and "USD" (refunds) and mixed Decimal precision contradict one-explicit-currency exact money (9.1, profile section 7).
- `DELETE /finance/refunds/:id` and the payment-plan route open to a payer role conflict with append-only history and explicit agreement states.

**OPEN items**
- OPEN (decision id `DECISION::BP-FIN-MANUAL-SETTLEMENT-001`): owner approval of manual settlement and the cash custody, till and receipt policy (LB-07-FINANCE, PROFILE-R1).
- OPEN (decision id `DECISION::BP-FIN-CORRECTION-001`): the school's approver roles and reversal authority.
- OPEN (decision id `DECISION::BP-FINANCE-APPROVAL-POLICY-001`): approval thresholds exist in no accepted policy; none is invented.
- OPEN (decision id `DECISION::BP-FIN-VIEW-001`): the reporting currency conversion contract, if any, is undecided; views stay grouped by currency.
- OPEN (decision id `DECISION::BP-AID-POLICY-001`): aid policy inputs, prohibited proxies and fairness evidence belong to the school and counsel and are undecided.

### Source candidates and spans (from BLUEPRINT_RECONCILIATION.json)

| Candidate | Outcome | Disposition | Carried by |
|---|---|---|---|
| `BP-CAND-0034` | Corrections and soft deletion preserve retained history. | ACCEPTED | BP-FIN-CORRECTION-001 (FR-019) |
| `BP-CAND-0057` | Financial lifecycle concepts remain separate exact-money records. | ACCEPTED | BP-FIN-CORRECTION-001 (FR-019), BP-FIN-MANUAL-SETTLEMENT-001 (FR-021), BP-FIN-VIEW-001 (FR-022) |
| `BP-CAND-0247` | Financial capability admission is atomic and separate from billing feature labels. | ACCEPTED | BP-FIN-MANUAL-SETTLEMENT-001 (FR-021) |
| `BP-CAND-0248` | Financial facts remain attributable immutable or versioned events. | ACCEPTED | BP-FIN-CORRECTION-001 (FR-019) |
| `BP-CAND-0249` | Balances expose complete as-of financial state including uncertainty. | ACCEPTED | BP-FIN-VIEW-001 (FR-022) |
| `BP-CAND-0256` | Invoice correction preserves issued history. | ACCEPTED | BP-FIN-CORRECTION-001 (FR-019) |
| `BP-CAND-0258` | Manual settlement records evidence without impersonating provider state. | ACCEPTED | BP-FIN-MANUAL-SETTLEMENT-001 (FR-021) |
| `BP-CAND-0259` | Manual settlement cannot double-use references or overallocate value. | ACCEPTED | BP-FIN-MANUAL-SETTLEMENT-001 (FR-021) |
| `BP-CAND-0269` | Each adjustment has distinct authority and conserves remaining value. | ACCEPTED | BP-FIN-CORRECTION-001 (FR-019) |
| `BP-CAND-0270` | Financial approval thresholds come only from reviewed policy. | ACCEPTED | BP-FINANCE-APPROVAL-POLICY-001 (FR-024) |
| `BP-CAND-0271` | Aid policy is explicit, fair and separately admitted. | ACCEPTED | BP-AID-POLICY-001 (FR-018) |
| `BP-CAND-0272` | Aid evidence, decision, reservation and appeal remain separate states. | ACCEPTED | BP-AID-APPEAL-001 (FR-014), BP-AID-APPLICATION-001 (FR-015), BP-AID-DECISION-001 (FR-017) |
| `BP-CAND-0273` | Aid credits and payments preserve ledger truth and recipient privacy. | ACCEPTED | BP-AID-CREDIT-001 (FR-016) |
| `BP-CAND-0274` | All finance presentations reconcile to one complete scoped cohort. | ACCEPTED | BP-FIN-EXPORT-001 (FR-020), BP-FIN-VIEW-001 (FR-022) |
| `BP-CAND-0275` | Financial reads and downloads require current purpose and resource authority. | ACCEPTED | BP-FIN-EXPORT-001 (FR-020), BP-FIN-VIEW-001 (FR-022) |
| `BP-CAND-0276` | Accounting and tax exports require separate semantic authority. | ACCEPTED | BP-FINANCE-ACCOUNTING-EXPORT-001 (FR-023) |
| `BP-CAND-0277` | Debt actions are separate governed operations with education safeguards. | ACCEPTED | BP-FINANCE-DEBT-ACTION-001 (FR-025) |
| `BP-CAND-0278` | Payment plans require explicit agreement and recoverable state transitions. | ACCEPTED | BP-FINANCE-PAYMENT-PLAN-001 (FR-026) |
| `BP-CAND-0279` | Finance proof exercises authoritative boundaries and competing effects. | ACCEPTED | BP-FINANCE-VERIFICATION-001 (FR-027) |
| `BP-CAND-0344` | Financial evidence identity is independent of user-visible payment ceremonies. | ACCEPTED | BP-FIN-MANUAL-SETTLEMENT-001 (FR-021) |
| `BP-CAND-0476` | Separate exact-money policy, obligation, settlement, allocation, adjustment and dispute states. | ACCEPTED | BP-FIN-CORRECTION-001 (FR-019), BP-FIN-EXPORT-001 (FR-020), BP-FIN-MANUAL-SETTLEMENT-001 (FR-021), BP-FIN-VIEW-001 (FR-022) |
| `BP-CAND-0489` | Append corrections and reconcile privacy-rights copies without deleting protected history generically. | ACCEPTED | BP-FIN-CORRECTION-001 (FR-019) |
| `BP-CAND-0710` | Reconcile alumni contributions through exact provider/manual finance contracts and separate communication consent. | ACCEPTED | BP-FIN-CORRECTION-001 (FR-019), BP-FIN-EXPORT-001 (FR-020), BP-FIN-MANUAL-SETTLEMENT-001 (FR-021), BP-FIN-VIEW-001 (FR-022) |

| Span | BLUEPRINT.md location | Classification | Excerpt | Candidate |
|---|---|---|---|---|
| `BP-SPAN-0056` | # 2. Canonical Domain & Persistence Model > ## 2.1 Persistence invariants | NORMATIVE | - Mutable business state is versioned. Financial, academic, provider, audit and issued-document history is append-only/superseding rather than overwritten. Soft deletion ends active memberships/visibility only where the domain... | `BP-CAND-0034` |
| `BP-SPAN-0398` | # 9. Finance & Payments > ## 9.1 Exact-money and ledger invariants | NORMATIVE | - Settled rows are never edited or deleted. Corrections append compensating or superseding facts with reason, actor, approvals and retained provenance. | `BP-CAND-0034` |
| `BP-SPAN-0085` | ## 2.6 Assessment, grade and report-card aggregates > ## 2.7 Exact-money finance aggregates | NORMATIVE | Fee policy/version, obligation/invoice, manual/provider settlement, allocation, credit/waiver, refund/reversal/dispute/write-off/correction and report projection are distinct. Every value has currency and immutable provenance. | `BP-CAND-0057` |
| `BP-SPAN-0391` | ## 8.6 Required acceptance evidence before activation > # 9. Finance & Payments | NORMATIVE | No finance operation is currently product-approved or profile-enabled. The controlled-draft parents `BP-FIN-FEES-001`, `BP-FIN-PROVIDER-SETTLEMENT-001`, `BP-FIN-ADJUSTMENT-001`, `BP-FIN-REPORT-001` and `BP-FIN-AID-001` are... | `BP-CAND-0247` |
| `BP-SPAN-0394` | # 9. Finance & Payments > ## 9.1 Exact-money and ledger invariants | NORMATIVE | - Fee definition, fee-version publication, obligation/invoice, settlement, allocation, credit/waiver, refund, reversal, dispute, write-off and correction are separate immutable/versioned facts. A mutable `balance`, “paid” flag... | `BP-CAND-0248` |
| `BP-SPAN-0396` | # 9. Finance & Payments > ## 9.1 Exact-money and ledger invariants | NORMATIVE | - An authorized balance or invoice status is a derived, as-of projection over the complete authoritative cohort. It exposes pending, disputed and indeterminate amounts rather than forcing them into paid/unpaid. | `BP-CAND-0249` |
| `BP-SPAN-0406` | ## 9.1 Exact-money and ledger invariants > ## 9.2 Fee definition, publication and invoicing | NORMATIVE | 5. A corrected fee or learner state creates a credit/superseding version under policy; it never rewrites a previously issued invoice or payment history. | `BP-CAND-0256` |
| `BP-SPAN-0409` | ## 9.2 Fee definition, publication and invoicing > ## 9.3 Manual settlement | NORMATIVE | Cash or verified bank evidence may be recorded only under `BP-FIN-MANUAL-SETTLEMENT-001` by an authorized actor. The command includes payer, tenant/school, receipt/bank reference namespace, captured date, amount/currency... | `BP-CAND-0258` |
| `BP-SPAN-0410` | ## 9.2 Fee definition, publication and invoicing > ## 9.3 Manual settlement | NORMATIVE | Duplicate/reused references, wrong payer/school/currency, over-allocation and concurrent correction fail closed. Cash custody, till/deposit reconciliation, two-person control and physical receipt policy are owner/profile... | `BP-CAND-0259` |
| `BP-SPAN-0423` | ## 9.4 Provider settlement > ## 9.5 Allocation, adjustment and refund | NORMATIVE | Refund, reversal, chargeback/dispute, waiver/credit, write-off and correction are distinct transitions under `BP-FIN-ADJUSTMENT-001`: - the source settlement/obligation and remaining exact headroom are locked or atomically... | `BP-CAND-0269` |
| `BP-SPAN-0424` | ## 9.4 Provider settlement > ## 9.5 Allocation, adjustment and refund | NORMATIVE | There is no Blueprint auto-approval threshold. The owner-approved policy may define proportionate thresholds only after fraud, fairness, currency and separation-of-duty review. | `BP-CAND-0270` |
| `BP-SPAN-0426` | ## 9.5 Allocation, adjustment and refund > ## 9.6 Financial aid candidate | NORMATIVE | `BP-FIN-AID-001` remains disabled until the country/institution/programme profile identifies eligible inputs, prohibited proxies, reviewer/conflicts, fairness evidence, notice/reasons, appeal/correction, exact funding currency... | `BP-CAND-0271` |
| `BP-SPAN-0427` | ## 9.5 Allocation, adjustment and refund > ## 9.6 Financial aid candidate | NORMATIVE | Application, sensitive evidence verification, recommendation, decision, award, reservation, disbursement/credit, correction and appeal are separate states. No grade, attendance, income, bereavement, sibling/staff relationship... | `BP-CAND-0272` |
| `BP-SPAN-0428` | ## 9.5 Allocation, adjustment and refund > ## 9.6 Financial aid candidate | NORMATIVE | An award never edits an invoice balance or pretends to be a payment. A fee waiver/credit is an exact ledger transition; direct value transfer follows the provider settlement contract. Sponsors do not automatically see learner... | `BP-CAND-0273` |
| `BP-SPAN-0430` | ## 9.6 Financial aid candidate > ## 9.7 Statements, receipts and reporting | NORMATIVE | Every finance screen, statement, invoice, receipt, report and export is generated from the same complete authoritative row cohort and includes currency, tenant, leaf-school/payer scope, as-of time/version and source document... | `BP-CAND-0274` |
| `BP-SPAN-0431` | ## 9.6 Financial aid candidate > ## 9.7 Statements, receipts and reporting | NORMATIVE | Access is purpose/resource bound. “Finance,” “owner,” “principal,” guardian or sponsor is not blanket permission. Lists minimize learner identity and use bounded stable cursor pagination without leaking unauthorized counts.... | `BP-CAND-0275` |
| `BP-SPAN-0432` | ## 9.6 Financial aid candidate > ## 9.7 Statements, receipts and reporting | NORMATIVE | General-ledger, tax, regulatory, donor or accounting-provider output is a separate candidate. BrightPath does not claim a debit/credit/tax interpretation, auto-post an external ledger or call a transfer tax-deductible without the... | `BP-CAND-0276` |
| `BP-SPAN-0434` | ## 9.7 Statements, receipts and reporting > ## 9.8 Collection policy and payer support candidates | NORMATIVE | Payment plans, reminders, late fees, service restrictions, debt collection and write-off behavior are disabled by default. An approved policy must define actors, legal basis, eligible obligations, exact money/currency, hardship... | `BP-CAND-0277` |
| `BP-SPAN-0435` | ## 9.7 Statements, receipts and reporting > ## 9.8 Collection policy and payer support candidates | NORMATIVE | A payment-plan proposal, counteroffer, acceptance, installment, missed due date, renegotiation, cancellation and completion are explicit states. Silence never accepts terms; missed payment never automatically terminates... | `BP-CAND-0278` |
| `BP-SPAN-0437` | ## 9.8 Collection policy and payer support candidates > ## 9.9 Required acceptance and production evidence | NORMATIVE | Independent tests cover exact decimal/rounding and multiple currencies; duplicate and concurrent invoice cohorts; stale enrollment/policy; tenant/school/payer IDOR; reused references; over/under/unallocated settlement; callback... | `BP-CAND-0279` |
| `BP-SPAN-0540` | ## 12.4 Constrained-device and connectivity envelope > ## 12.5 Payments and financial inclusion | NORMATIVE | The finance state machine in Chapter 9 is canonical. Manual cash/bank evidence never impersonates provider success; automated reference matching is a proposal requiring authorized review unless the provider contract supplies... | `BP-CAND-0344` |
| `BP-SPAN-0749` | ## 17.5 Grades and report cards > ## 17.6 Finance and provider effects | NORMATIVE | Fee policy publication, invoice/obligation, settlement, allocation, adjustment, refund/dispute and report are separate exact-money state machines in Chapter 9. A client action/provider request is not settlement; balance/status is... | `BP-CAND-0476` |
| `BP-SPAN-0769` | ## 17.11 Subscription/profile and account pending decisions > ## 17.12 Correction, deletion and incident workflows | NORMATIVE | Correction never mutates immutable money, academic, audit or provider history in place; it appends a new fact/projection and links the superseded version. Rights/ deletion cases inventory primary data... | `BP-CAND-0489` |
| `BP-SPAN-1215` | ### Alumni Onboarding Workflow > ### Contribution Workflow | NORMATIVE | 1. The authorized contributor selects a versioned purpose and exact currency/ amount under the enabled provider or manual-settlement capability 2. NestJS creates an idempotent contribution intent bound to the configured... | `BP-CAND-0710` |

### Requirement decisions (from BLUEPRINT_REQUIREMENT_DECISIONS.json)

| Requirement | Decision id | Disposition | Register parent | Source refs | Candidates |
|---|---|---|---|---|---|
| `BP-AID-APPEAL-001` | `DECISION::BP-AID-APPEAL-001` | APPROVED_REQUIREMENT | BP-FIN-AID-001 | BLUEPRINT.md§9 | BP-CAND-0272 |
| `BP-AID-APPLICATION-001` | `DECISION::BP-AID-APPLICATION-001` | APPROVED_REQUIREMENT | BP-FIN-AID-001 | BLUEPRINT.md§9 | BP-CAND-0272 |
| `BP-AID-CREDIT-001` | `DECISION::BP-AID-CREDIT-001` | APPROVED_REQUIREMENT | BP-FIN-AID-001 | BLUEPRINT.md§9 | BP-CAND-0273 |
| `BP-AID-DECISION-001` | `DECISION::BP-AID-DECISION-001` | APPROVED_REQUIREMENT | BP-FIN-AID-001 | BLUEPRINT.md§9 | BP-CAND-0272 |
| `BP-AID-POLICY-001` | `DECISION::BP-AID-POLICY-001` | APPROVED_REQUIREMENT | BP-FIN-AID-001 | BLUEPRINT.md§9 | BP-CAND-0271 |
| `BP-FIN-CORRECTION-001` | `DECISION::BP-FIN-CORRECTION-001` | APPROVED_REQUIREMENT | BP-FIN-ADJUSTMENT-001 | BLUEPRINT.md§9 | BP-CAND-0034, BP-CAND-0057, BP-CAND-0248, BP-CAND-0256, BP-CAND-0269, BP-CAND-0476, BP-CAND-0489, BP-CAND-0710 |
| `BP-FIN-EXPORT-001` | `DECISION::BP-FIN-EXPORT-001` | APPROVED_REQUIREMENT | BP-FIN-REPORT-001 | BLUEPRINT.md§9 | BP-CAND-0274, BP-CAND-0275, BP-CAND-0476, BP-CAND-0710 |
| `BP-FIN-MANUAL-SETTLEMENT-001` | `DECISION::BP-FIN-MANUAL-SETTLEMENT-001` | APPROVED_REQUIREMENT | NONE | BLUEPRINT.md§9 | BP-CAND-0057, BP-CAND-0247, BP-CAND-0258, BP-CAND-0259, BP-CAND-0344, BP-CAND-0476, BP-CAND-0710 |
| `BP-FIN-VIEW-001` | `DECISION::BP-FIN-VIEW-001` | APPROVED_REQUIREMENT | BP-FIN-REPORT-001 | BLUEPRINT.md§9 | BP-CAND-0057, BP-CAND-0249, BP-CAND-0274, BP-CAND-0275, BP-CAND-0476, BP-CAND-0710 |
| `BP-FINANCE-ACCOUNTING-EXPORT-001` | `DECISION::BP-FINANCE-ACCOUNTING-EXPORT-001` | APPROVED_REQUIREMENT | NONE | BLUEPRINT.md§9\|BLUEPRINT.md#BP-CAND-0276 | BP-CAND-0276 |
| `BP-FINANCE-APPROVAL-POLICY-001` | `DECISION::BP-FINANCE-APPROVAL-POLICY-001` | APPROVED_REQUIREMENT | NONE | BLUEPRINT.md§9\|BLUEPRINT.md#BP-CAND-0270 | BP-CAND-0270 |
| `BP-FINANCE-DEBT-ACTION-001` | `DECISION::BP-FINANCE-DEBT-ACTION-001` | APPROVED_REQUIREMENT | NONE | BLUEPRINT.md§9\|BLUEPRINT.md#BP-CAND-0277 | BP-CAND-0277 |
| `BP-FINANCE-PAYMENT-PLAN-001` | `DECISION::BP-FINANCE-PAYMENT-PLAN-001` | APPROVED_REQUIREMENT | NONE | BLUEPRINT.md§9\|BLUEPRINT.md#BP-CAND-0278 | BP-CAND-0278 |
| `BP-FINANCE-VERIFICATION-001` | `DECISION::BP-FINANCE-VERIFICATION-001` | APPROVED_REQUIREMENT | NONE | BLUEPRINT.md§9\|BLUEPRINT.md#BP-CAND-0279 | BP-CAND-0279 |

Every decision above carries `implementation_approval: false`, `activation_approval: false` and `canonical_blueprint_admission: false`; none selects a policy value, provider, threshold or profile. Draft status of this file follows from that.

---

## Acceptance Criteria (Gherkin)

### US-18.1 — Record an approved cash or bank settlement exactly once

#### Scenario: Duplicate/replayed recording, reused receipt or bank references, wrong payer/learner/school/currency, stale invoice (BP-FIN-MANUAL-SETTLEMENT-AC-001)
*   **Given** a finance preparer at leaf S1, an issued obligation in the school currency, and cash and bank evidence in separate reference namespaces
*   **And** the operation or boundary of `BP-FIN-MANUAL-SETTLEMENT-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: authorized staff may record an approved cash or bank settlement only with payer, receipt/reference, currency, captured amount, allocation and evidence provenance. Manual entry never impersonates provider success and its correction/reversal remains append-only
*   **Then** duplicate/replayed recording, reused receipt or bank references, wrong payer/learner/school/currency, stale invoice, over-allocation, concurrent correction and lost response cannot create or silently alter more than one exact settlement. A manual settlement has no provider callback or provider-success state

#### Scenario: Creating an invoice must not mark settlement or imply refund approval (BP-BLUEPRINT-0057-R01-AC-001)
*   **Given** a finance preparer at leaf S1, an issued obligation in the school currency, and cash and bank evidence in separate reference namespaces
*   **And** the operation or boundary of `BP-FIN-MANUAL-SETTLEMENT-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: authorized staff may record an approved cash or bank settlement only with payer, receipt/reference, currency, captured amount, allocation and evidence provenance. Manual entry never impersonates provider success and its correction/reversal remains append-only
*   **Then** creating an invoice must not mark settlement or imply refund approval
*   **And** each amount retains currency and source transition through correction

#### Scenario: A declared finance parent, installed route or provider SDK must not enable invoicing, manual settlement, penalties (BP-BLUEPRINT-0247-R02-AC-001)
*   **Given** a finance parent declared in navigation, an installed finance route and a provider SDK on a profile that does not list invoicing, manual settlement, penalties or a provider operation
*   **And** the operation or boundary of `BP-FIN-MANUAL-SETTLEMENT-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: authorized staff may record an approved cash or bank settlement only with payer, receipt/reference, currency, captured amount, allocation and evidence provenance. Manual entry never impersonates provider success and its correction/reversal remains append-only
*   **Then** A declared finance parent, installed route or provider SDK must not enable invoicing, manual settlement, penalties or a provider operation
*   **And** an approved atomic operation can be admitted only with its own profile evidence

#### Scenario: Record cash and bank evidence under separate reference namespaces (BP-BLUEPRINT-0258-R01-AC-001)
*   **Given** a finance preparer at leaf S1, an issued obligation in the school currency, and cash and bank evidence in separate reference namespaces
*   **And** the operation or boundary of `BP-FIN-MANUAL-SETTLEMENT-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: authorized staff may record an approved cash or bank settlement only with payer, receipt/reference, currency, captured amount, allocation and evidence provenance. Manual entry never impersonates provider success and its correction/reversal remains append-only
*   **Then** record cash and bank evidence under separate reference namespaces
*   **And** neither can emit a provider-success state, and wrong school/payer/currency is rejected before posting. A cash or verified-bank command missing its captured date, custody/evidence provenance or source-reference namespace is rejected before a settlement fact is committed. Altering those fields on replay cannot overwrite the committed record
*   **And** authorized correction creates linked provenance without claiming provider settlement

#### Scenario: Two concurrent submissions reuse the same bank reference and two corrections compete for remaining value: at most one (BP-BLUEPRINT-0259-R01-AC-001)
*   **Given** a finance preparer at leaf S1, an issued obligation in the school currency, and cash and bank evidence in separate reference namespaces
*   **And** the case under test is: Two concurrent submissions reuse the same bank reference and two corrections compete for remaining value
*   **And** the operation or boundary of `BP-FIN-MANUAL-SETTLEMENT-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: authorized staff may record an approved cash or bank settlement only with payer, receipt/reference, currency, captured amount, allocation and evidence provenance. Manual entry never impersonates provider success and its correction/reversal remains append-only
*   **Then** two concurrent submissions reuse the same bank reference and two corrections compete for remaining value: at most one valid effect occurs and the printed receipt cannot establish settlement

#### Scenario: An SMS, STK/USSD screen or browser redirect cannot mark settlement (BP-BLUEPRINT-0344-R01-AC-001)
*   **Given** a finance preparer at leaf S1, an issued obligation in the school currency, and cash and bank evidence in separate reference namespaces
*   **And** the operation or boundary of `BP-FIN-MANUAL-SETTLEMENT-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: authorized staff may record an approved cash or bank settlement only with payer, receipt/reference, currency, captured amount, allocation and evidence provenance. Manual entry never impersonates provider success and its correction/reversal remains append-only
*   **Then** an SMS, STK/USSD screen or browser redirect cannot mark settlement
*   **And** ambiguous bank matching remains a proposal unless exact authoritative account/intent/reference binding is proved

#### Scenario: Lose provider response for a contribution, then retry and send a manual receipt (BP-BLUEPRINT-0710-R03-AC-001)
*   **Given** a provider payment whose response was lost and retried, and a manual receipt later recorded by a preparer at S1 for the same contribution
*   **And** the operation or boundary of `BP-FIN-MANUAL-SETTLEMENT-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: authorized staff may record an approved cash or bank settlement only with payer, receipt/reference, currency, captured amount, allocation and evidence provenance. Manual entry never impersonates provider success and its correction/reversal remains append-only
*   **Then** lose provider response for a contribution, then retry and send a manual receipt
*   **And** the original authentic settlement identity remains authoritative with no duplicate charge

---

### US-18.2 — Append a balanced correction that preserves prior ledger facts

#### Scenario: Stale base, wrong source/currency, concurrent adjustment and response loss yield one balanced correction (BP-FIN-CORRECTION-AC-001)
*   **Given** an invoice that is partly settled, a preparer and a distinct approver, and remaining headroom on the settled source
*   **And** the operation or boundary of `BP-FIN-CORRECTION-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: append one authorized financial correction that preserves prior ledger facts
*   **Then** stale base, wrong source/currency, concurrent adjustment and response loss yield one balanced correction and immutable provenance

#### Scenario: Withdraw a learner with active memberships and settled/published history: only active operational memberships close (BP-BLUEPRINT-0034-R02-AC-001)
*   **Given** a learner being withdrawn who has active memberships and settled and published history, and a preparer with a distinct approver
*   **And** the operation or boundary of `BP-FIN-CORRECTION-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: append one authorized financial correction that preserves prior ledger facts
*   **Then** withdraw a learner with active memberships and settled/published history: only active operational memberships close
*   **And** corrections append links and prior financial/academic facts remain intact

#### Scenario: Change an invoice policy and process a refund: original invoice, settlement (BP-BLUEPRINT-0248-R01-AC-001)
*   **Given** an invoice that is partly settled, a preparer and a distinct approver, and remaining headroom on the settled source
*   **And** the case under test is: Change an invoice policy and process a refund
*   **And** the operation or boundary of `BP-FIN-CORRECTION-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: append one authorized financial correction that preserves prior ledger facts
*   **Then** change an invoice policy and process a refund: original invoice, settlement and correction facts remain reconstructable and a mutable balance cannot replace them

#### Scenario: Correct a fee after an invoice is issued and partly settled: issue a linked credit/superseding fact (BP-BLUEPRINT-0256-R02-AC-001)
*   **Given** an invoice that is partly settled, a preparer and a distinct approver, and remaining headroom on the settled source
*   **And** the case under test is: Correct a fee after an invoice is issued and partly settled
*   **And** the operation or boundary of `BP-FIN-CORRECTION-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: append one authorized financial correction that preserves prior ledger facts
*   **Then** correct a fee after an invoice is issued and partly settled: issue a linked credit/superseding fact without modifying the old invoice or payment record

#### Scenario: Race refund, credit and reversal on one settled source: no transition exceeds remaining headroom (BP-BLUEPRINT-0269-R06-AC-001)
*   **Given** an invoice that is partly settled, a preparer and a distinct approver, and remaining headroom on the settled source
*   **And** the case under test is: Race refund, credit and reversal on one settled source
*   **And** the operation or boundary of `BP-FIN-CORRECTION-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: append one authorized financial correction that preserves prior ledger facts
*   **Then** race refund, credit and reversal on one settled source: no transition exceeds remaining headroom
*   **And** provider refund timeout stays indeterminate and original receipts remain attributable

#### Scenario: Correct a payment or published grade and request generic deletion (BP-BLUEPRINT-0489-R03-AC-001)
*   **Given** a settled payment and a published grade that each need correction, a generic deletion request, and lawful copies or holds
*   **And** the operation or boundary of `BP-FIN-CORRECTION-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: append one authorized financial correction that preserves prior ledger facts
*   **Then** correct a payment or published grade and request generic deletion
*   **And** append linked correction and reconcile lawful copies/holds rather than overwrite or delete immutable history

---

### US-18.3 — View financial reports reconciled to one complete cohort

#### Scenario: Scope/filter/source version, row currency, completeness and estimates reconcile to the same authoritative cohort under (BP-FIN-VIEW-AC-001)
*   **Given** a cohort with settled, pending, disputed and indeterminate amounts in one currency and a sibling-school payer history
*   **And** the operation or boundary of `BP-FIN-VIEW-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: view one authorized financial report projection
*   **Then** scope/filter/source version, row currency, completeness and estimates reconcile to the same authoritative cohort under concurrent change

#### Scenario: A payer with settled, pending, disputed and indeterminate amounts receives a complete currency-grouped as-of projection (BP-BLUEPRINT-0249-R02-AC-001)
*   **Given** a cohort with settled, pending, disputed and indeterminate amounts in one currency and a sibling-school payer history
*   **And** the operation or boundary of `BP-FIN-VIEW-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: view one authorized financial report projection
*   **Then** A payer with settled, pending, disputed and indeterminate amounts receives a complete currency-grouped as-of projection
*   **And** paging cannot remove an obligation from the total

#### Scenario: A filtered paginated view and export for the same as-of cohort agree exactly by currency (BP-BLUEPRINT-0274-R01-AC-001)
*   **Given** a cohort with settled, pending, disputed and indeterminate amounts in one currency and a sibling-school payer history
*   **And** the operation or boundary of `BP-FIN-VIEW-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: view one authorized financial report projection
*   **Then** A filtered paginated view and export for the same as-of cohort agree exactly by currency
*   **And** no unauthorized rows, omitted pages or implicit conversion alters totals

#### Scenario: A finance role or sponsor cannot read a sibling school payer history (BP-BLUEPRINT-0275-R01-AC-001)
*   **Given** a cohort with settled, pending, disputed and indeterminate amounts in one currency and a sibling-school payer history
*   **And** the operation or boundary of `BP-FIN-VIEW-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: view one authorized financial report projection
*   **Then** A finance role or sponsor cannot read a sibling school payer history
*   **And** relationship revocation denies new document capability issuance or renewal at the next authoritative boundary. A previously issued direct-byte capability remains bounded by its declared expiry, or an approved proxy applies its request/range/chunk cutoff. No immediate recall of disclosed bytes is claimed
*   **And** list counts reveal no unauthorized learners

#### Scenario: Issue an obligation from an approved fee version, record distinct authenticated/manual settlement (BP-BLUEPRINT-0476-FRESH012-AC-001)
*   **Given** an approved fee version, an issued obligation, one authenticated and one manual settlement, an exact allocation and a permitted correction or refund
*   **And** the operation or boundary of `BP-FIN-VIEW-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: view one authorized financial report projection
*   **Then** issue an obligation from an approved fee version, record distinct authenticated/manual settlement, allocate exact money, append a permitted correction/refund and render the source-bound report. Each stage has its own identity and admission
*   **And** initiation alone cannot settle, correction cannot erase history and reports reconcile by currency and complete cohort

---

### US-18.4 — Export finance data and accounting output under their own authority

#### Scenario: Generation, disclosure, download/revocation and irreversible recipient behavior satisfy BP-EXPORT-001 (BP-FIN-EXPORT-AC-001)
*   **Given** a stable source snapshot, an export capability, and no approved accounting contract
*   **And** the operation or boundary of `BP-FIN-EXPORT-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: generate one authorized financial export from a stable source snapshot
*   **Then** generation, disclosure, download/revocation and irreversible recipient behavior satisfy `BP-EXPORT-001` without calling a partial/capped/live traversal complete

#### Scenario: A filtered paginated view and export for the same as-of cohort agree exactly by currency (BP-BLUEPRINT-0274-R02-AC-001)
*   **Given** a stable source snapshot, an export capability, and no approved accounting contract
*   **And** the operation or boundary of `BP-FIN-EXPORT-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: generate one authorized financial export from a stable source snapshot
*   **Then** A filtered paginated view and export for the same as-of cohort agree exactly by currency
*   **And** no unauthorized rows, omitted pages or implicit conversion alters totals

#### Scenario: A finance role or sponsor cannot read a sibling school payer history (BP-BLUEPRINT-0275-R02-AC-001)
*   **Given** a stable source snapshot, an export capability, and no approved accounting contract
*   **And** the operation or boundary of `BP-FIN-EXPORT-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: generate one authorized financial export from a stable source snapshot
*   **Then** A finance role or sponsor cannot read a sibling school payer history
*   **And** relationship revocation denies new document capability issuance or renewal at the next authoritative boundary. A previously issued direct-byte capability remains bounded by its declared expiry, or an approved proxy applies its request/range/chunk cutoff. No immediate recall of disclosed bytes is claimed
*   **And** list counts reveal no unauthorized learners

#### Scenario: A fee receipt cannot auto-post an external ledger or claim tax deductibility (BP-FINANCE-ACCOUNTING-EXPORT-AC-001)
*   **Given** a stable source snapshot, an export capability, and no approved accounting contract
*   **And** the operation or boundary of `BP-FINANCE-ACCOUNTING-EXPORT-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the controlled boundary is exercised, including by operations outside the granted capability set (outcome under test: accounting and tax exports require separate semantic authority)
*   **Then** A fee receipt cannot auto-post an external ledger or claim tax deductibility
*   **And** an admitted export reconciles debit/credit meaning and target-system acknowledgement under a versioned jurisdiction/accounting contract

---

### US-18.5 — Take approval thresholds only from reviewed policy

#### Scenario: Absent threshold policy never auto-approves a refund (BP-FINANCE-APPROVAL-POLICY-AC-001)
*   **Given** no approved threshold policy, then a versioned currency-aware threshold policy
*   **And** the operation or boundary of `BP-FINANCE-APPROVAL-POLICY-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the controlled boundary is exercised, including by operations outside the granted capability set (outcome under test: financial approval thresholds come only from reviewed policy)
*   **Then** absent threshold policy never auto-approves a refund
*   **And** A configured threshold is currency-aware, versioned and cannot bypass required separation of duties through splitting requests

---

### US-18.6 — Govern debt actions and payment plans as separate operations with education safeguards

#### Scenario: Non-response and late payment never create a risk score or deny health/education access (BP-FINANCE-DEBT-ACTION-AC-001)
*   **Given** a learner with an overdue obligation, a payer, and no approved collection policy
*   **And** the operation or boundary of `BP-FINANCE-DEBT-ACTION-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the controlled boundary is exercised, including by operations outside the granted capability set (outcome under test: debt actions are separate governed operations with education safeguards)
*   **Then** non-response and late payment never create a risk score or deny health/education access
*   **And** each reminder, penalty and collection action needs its own basis, notice, hardship, dispute and cost policy

#### Scenario: A proposal or silence cannot create agreement (BP-FINANCE-PAYMENT-PLAN-AC-001)
*   **Given** a learner with an overdue obligation, a payer, and no approved collection policy
*   **And** the operation or boundary of `BP-FINANCE-PAYMENT-PLAN-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: payment plans require explicit agreement and recoverable state transitions
*   **Then** A proposal or silence cannot create agreement
*   **And** missed installment opens the specified review state rather than terminating school access, and renegotiation preserves prior terms. A support or aid referral from a payment-plan case does not grant academic, counseling or conduct actors access to payer history, private terms or family finance evidence. Only the separately authorized minimum referral fields are disclosed
*   **And** denial and later relationship revocation do not alter the agreed plan history

---

### US-18.7 — Run aid as separate evidence, decision, award and appeal states

#### Scenario: Eligibility inputs, authority, fairness, conflicts, notice/appeal, currency/accounting (BP-AID-POLICY-AC-001)
*   **Given** an aid programme with no approved policy version, a draft policy naming eligibility inputs, authority, fairness checks, conflicts, notice/appeal, currency/accounting and an effective time, and no application control yet available
*   **And** the operation or boundary of `BP-AID-POLICY-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: publish/supersede one scholarship/sponsor/aid policy
*   **Then** eligibility inputs, authority, fairness, conflicts, notice/appeal, currency/accounting and version effective time must be approved before any application control appears

#### Scenario: A funding programme without current eligibility, prohibited-proxy, appeal, currency (BP-BLUEPRINT-0271-R01-AC-001)
*   **Given** a funding programme that lacks at least one of current eligibility, prohibited-proxy, appeal, currency and headroom policy, and an applicant with no grade or income field
*   **And** the operation or boundary of `BP-AID-POLICY-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: publish/supersede one scholarship/sponsor/aid policy
*   **Then** A funding programme without current eligibility, prohibited-proxy, appeal, currency and headroom policy cannot decide or disburse aid
*   **And** absence of a grade or income field does not create a default rejection

#### Scenario: Duplicate, late, inaccessible, sensitive-data, identity and response-loss cases create one application (BP-AID-APPLICATION-AC-001)
*   **Given** an approved aid policy version, an applicant submitting minimum-data evidence including a duplicate, a late and an inaccessible-channel submission, sensitive evidence, and a lost response
*   **And** the operation or boundary of `BP-AID-APPLICATION-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: submit one minimum-data aid application under a current policy
*   **Then** duplicate, late, inaccessible, sensitive-data, identity and response-loss cases create one application without eligibility or award inference

#### Scenario: Submitting sensitive evidence neither grants an award nor renews it (BP-BLUEPRINT-0272-R01-AC-001)
*   **Given** an approved aid policy version with a budget, an applicant with sensitive evidence and a conflicted reviewer
*   **And** the operation or boundary of `BP-AID-APPLICATION-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: submit one minimum-data aid application under a current policy
*   **Then** submitting sensitive evidence neither grants an award nor renews it
*   **And** A model score or disability never automatically decides aid, and conflicted reviewers cannot open unrelated evidence

#### Scenario: Opaque automation cannot decide (BP-AID-DECISION-AC-001)
*   **Given** a submitted aid application under a policy version that has since gone stale or exhausted its budget, a conflicted reviewer, an opaque automated score and a duplicate decision attempt
*   **And** the operation or boundary of `BP-AID-DECISION-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: record one authorized reasoned aid decision
*   **Then** opaque automation cannot decide
*   **And** reviewer conflict, stale policy/budget, duplicate decision, notice and appeal retain one human-accountable outcome

#### Scenario: Submitting sensitive evidence neither grants an award nor renews it (BP-BLUEPRINT-0272-R02-AC-001)
*   **Given** an approved aid policy version with a budget, an applicant with sensitive evidence and a conflicted reviewer
*   **And** the operation or boundary of `BP-AID-DECISION-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: record one authorized reasoned aid decision
*   **Then** submitting sensitive evidence neither grants an award nor renews it
*   **And** A model score or disability never automatically decides aid, and conflicted reviewers cannot open unrelated evidence

#### Scenario: Budget/concurrency, wrong obligation/currency, partial allocation, revocation (BP-AID-CREDIT-AC-001)
*   **Given** an approved aid award with a budget, an obligation in a different currency, a partly allocated credit and two concurrent redemptions
*   **And** the operation or boundary of `BP-AID-CREDIT-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: apply one approved aid award/credit with exact-money provenance
*   **Then** budget/concurrency, wrong obligation/currency, partial allocation, revocation and correction conserve awarded/redeemed headroom

#### Scenario: An award creates neither payment success nor a mutable invoice balance (BP-BLUEPRINT-0273-R01-AC-001)
*   **Given** an approved aid award, a funding sponsor and an obligation with an exact ledger balance
*   **And** the operation or boundary of `BP-AID-CREDIT-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: apply one approved aid award/credit with exact-money provenance
*   **Then** an award creates neither payment success nor a mutable invoice balance
*   **And** A credit is a distinct exact ledger fact and a sponsor cannot read family or academic details by funding it

#### Scenario: Standing, timing, reviewer separation, evidence, notice and resulting correction are explicit and auditable (BP-AID-APPEAL-AC-001)
*   **Given** an issued aid decision, an applicant with standing inside the appeal window, and a reviewer distinct from the original decider
*   **And** the operation or boundary of `BP-AID-APPEAL-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: submit/decide one aid appeal without rewriting the original decision
*   **Then** standing, timing, reviewer separation, evidence, notice and resulting correction are explicit and auditable

#### Scenario: Submitting sensitive evidence neither grants an award nor renews it (BP-BLUEPRINT-0272-R03-AC-001)
*   **Given** an approved aid policy version with a budget, an applicant with sensitive evidence and a conflicted reviewer
*   **And** the operation or boundary of `BP-AID-APPEAL-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: submit/decide one aid appeal without rewriting the original decision
*   **Then** submitting sensitive evidence neither grants an award nor renews it
*   **And** A model score or disability never automatically decides aid, and conflicted reviewers cannot open unrelated evidence

---

### US-18.8 — Prove finance with competing effects and real red/green mutations

#### Scenario: The acceptance matrix must detect duplicate cohorts, wrong scope, callback forgery, allocation/refund races (BP-FINANCE-VERIFICATION-AC-001)
*   **Given** the finance acceptance matrix and a mutation harness
*   **And** the operation or boundary of `BP-FINANCE-VERIFICATION-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the controlled boundary is exercised, including by operations outside the granted capability set (outcome under test: finance proof exercises authoritative boundaries and competing effects)
*   **Then** the acceptance matrix must detect duplicate cohorts, wrong scope, callback forgery, allocation/refund races, partial paging and post-revocation reconciliation defects with actual RED/GREEN mutations. The finance evidence matrix separately names and exercises decimal rounding and multiple currencies
*   **And** stale enrollment/policy
*   **And** reused references
*   **And** under-, over- and unallocated value
*   **And** callback canonicalization, replay and callback-before-initiation
*   **And** timeout, late success and provider outage
*   **And** dispute/reversal
*   **And** document-version reconciliation
*   **And** relationship revocation and offline duplicate replay. A missing or stale result for any named boundary prevents that boundary's completion
*   **And** mocks and sandbox results remain labeled and cannot establish live settlement

### US-18.9 — Refund settled value through the ledger, never by editing history

#### Scenario: Excess/concurrent refund, stale approval, provider ambiguity, late outcome (BP-PAYMENT-REFUND-AC-001)
*   **Given** a conclusively recorded settlement with remaining headroom, a refund requester and a distinct approver, and no approved threshold policy
*   **And** the operation or boundary of `BP-PAYMENT-REFUND-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: request/approve/reconcile one exact refund under configured separation of duties
*   **Then** excess/concurrent refund, stale approval, provider ambiguity, late outcome and lost response retain one refundable headroom and never label provider success early

#### Scenario: Race refund/allocation with a late authenticated callback (BP-BLUEPRINT-0058-R05-AC-001)
*   **Given** a settlement allocated to two obligations and a provider callback that may still arrive, and a refund competing with a new allocation
*   **And** the operation or boundary of `BP-PAYMENT-REFUND-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: request/approve/reconcile one exact refund under configured separation of duties
*   **Then** race refund/allocation with a late authenticated callback: conserve captured amount by account/currency and keep ambiguous outcomes reserved until reconciliation

#### Scenario: Race refund, credit and reversal on one settled source (BP-BLUEPRINT-0269-R01-AC-001)
*   **Given** one settled source, a refund, a credit and a reversal prepared concurrently, and a provider refund whose response is lost
*   **And** the operation or boundary of `BP-PAYMENT-REFUND-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: request/approve/reconcile one exact refund under configured separation of duties
*   **Then** race refund, credit and reversal on one settled source: no transition exceeds remaining headroom
*   **And** provider refund timeout stays indeterminate and original receipts remain attributable

#### Scenario: Approve inbound collection only and attempt payout, recurring mandate or refund (BP-BLUEPRINT-0450-AC-001)
*   **Given** a capability admitted for inbound collection and an actor attempting a refund or payout under it
*   **And** the operation or boundary of `BP-PAYMENT-REFUND-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: request/approve/reconcile one exact refund under configured separation of duties
*   **Then** approve inbound collection only and attempt payout, recurring mandate or refund; deny each capability lacking its own operation admission

#### Scenario: Create an invoice and provider initiation without settled funds (BP-BLUEPRINT-0476-R04-AC-001)
*   **Given** an issued obligation with no settled value, a provider initiation, and a refund request against a settlement that does not exist
*   **And** the operation or boundary of `BP-PAYMENT-REFUND-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: request/approve/reconcile one exact refund under configured separation of duties
*   **Then** create an invoice and provider initiation without settled funds; balance and receipt cannot represent settlement until the distinct authenticated ledger transition occurs

#### Scenario: Every legacy refund writer delegates or answers the disabled response (BP-FIN-REFUND-DELEGATION-AC-001)
*   **Given** the FR-028 inventory of refund writers, one delegated writer and one disabled writer
*   **And** the operation or boundary of `BP-PAYMENT-REFUND-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor calls a disabled writer and then a delegated writer
*   **Then** the disabled writer answers the single registered disabled response before any domain read
*   **And** the delegated writer records the same ledger fact, idempotency contract, capability decision and audit row as the replacement operation, and no legacy path writes `refunds`, `payments`, `invoices.amount_paid`/`balance` or `credit_notes`

---

## Test Coverage Map

One row per `ac_map` entry of every graph task; machine-readable twin: `features/anchors/BPA-FINANCE-ADJUSTMENTS.json`. D1 rows prove the specification trace; D2 the nonactivating policy-input and target-contract boundary; D3 the server trust/data primitive; D4 the joined journey across admitted surfaces; D5 target acceptance, adverse cases, mutation and recovery evidence.

FR-029 (US-18.9) deliberately has no row here yet: `BP-PAYMENT-REFUND-001` is not an `ac_map` entry of any of this feature's five graph tasks, so a row would name an anchor the catalogue does not admit and would also break the one-row-per-`ac_map`-entry rule this map keeps with `features/anchors/BPA-FINANCE-ADJUSTMENTS.json`. Until the catalogue rebind (STRUCT-CATALOGUE-REBIND) adds the refund paths, US-18.9's executable anchors are the Feature 19 US-19.9 ledger suite named in FR-029's acceptance obligations.

| Scenario | Task | Requirement | AC | Executable anchor |
|---|---|---|---|---|
| US-18.7 Standing, timing, reviewer separation, evidence, notice and resulting correction are explicit and auditable | PRODUCT-D1-BPA-FINANCE-ADJUSTMENTS | BP-AID-APPEAL-001 | BP-AID-APPEAL-AC-001 | `SPEC-CASE requirement-trace` |
| US-18.7 Submitting sensitive evidence neither grants an award nor renews it | PRODUCT-D1-BPA-FINANCE-ADJUSTMENTS | BP-AID-APPEAL-001 | BP-BLUEPRINT-0272-R03-AC-001 | `SPEC-CASE requirement-trace` |
| US-18.7 Duplicate, late, inaccessible, sensitive-data, identity and response-loss cases create one application | PRODUCT-D1-BPA-FINANCE-ADJUSTMENTS | BP-AID-APPLICATION-001 | BP-AID-APPLICATION-AC-001 | `SPEC-CASE requirement-trace` |
| US-18.7 Submitting sensitive evidence neither grants an award nor renews it | PRODUCT-D1-BPA-FINANCE-ADJUSTMENTS | BP-AID-APPLICATION-001 | BP-BLUEPRINT-0272-R01-AC-001 | `SPEC-CASE requirement-trace` |
| US-18.7 Budget/concurrency, wrong obligation/currency, partial allocation, revocation | PRODUCT-D1-BPA-FINANCE-ADJUSTMENTS | BP-AID-CREDIT-001 | BP-AID-CREDIT-AC-001 | `SPEC-CASE requirement-trace` |
| US-18.7 An award creates neither payment success nor a mutable invoice balance | PRODUCT-D1-BPA-FINANCE-ADJUSTMENTS | BP-AID-CREDIT-001 | BP-BLUEPRINT-0273-R01-AC-001 | `SPEC-CASE requirement-trace` |
| US-18.7 Opaque automation cannot decide | PRODUCT-D1-BPA-FINANCE-ADJUSTMENTS | BP-AID-DECISION-001 | BP-AID-DECISION-AC-001 | `SPEC-CASE requirement-trace` |
| US-18.7 Submitting sensitive evidence neither grants an award nor renews it | PRODUCT-D1-BPA-FINANCE-ADJUSTMENTS | BP-AID-DECISION-001 | BP-BLUEPRINT-0272-R02-AC-001 | `SPEC-CASE requirement-trace` |
| US-18.7 Eligibility inputs, authority, fairness, conflicts, notice/appeal, currency/accounting | PRODUCT-D1-BPA-FINANCE-ADJUSTMENTS | BP-AID-POLICY-001 | BP-AID-POLICY-AC-001 | `SPEC-CASE requirement-trace` |
| US-18.7 A funding programme without current eligibility, prohibited-proxy, appeal, currency | PRODUCT-D1-BPA-FINANCE-ADJUSTMENTS | BP-AID-POLICY-001 | BP-BLUEPRINT-0271-R01-AC-001 | `SPEC-CASE requirement-trace` |
| US-18.2 Stale base, wrong source/currency, concurrent adjustment and response loss yield one balanced correction | PRODUCT-D1-BPA-FINANCE-ADJUSTMENTS | BP-FIN-CORRECTION-001 | BP-FIN-CORRECTION-AC-001 | `SPEC-CASE requirement-trace` |
| US-18.2 Withdraw a learner with active memberships and settled/published history: only active operational memberships close | PRODUCT-D1-BPA-FINANCE-ADJUSTMENTS | BP-FIN-CORRECTION-001 | BP-BLUEPRINT-0034-R02-AC-001 | `SPEC-CASE requirement-trace` |
| US-18.2 Change an invoice policy and process a refund: original invoice, settlement | PRODUCT-D1-BPA-FINANCE-ADJUSTMENTS | BP-FIN-CORRECTION-001 | BP-BLUEPRINT-0248-R01-AC-001 | `SPEC-CASE requirement-trace` |
| US-18.2 Correct a fee after an invoice is issued and partly settled: issue a linked credit/superseding fact | PRODUCT-D1-BPA-FINANCE-ADJUSTMENTS | BP-FIN-CORRECTION-001 | BP-BLUEPRINT-0256-R02-AC-001 | `SPEC-CASE requirement-trace` |
| US-18.2 Race refund, credit and reversal on one settled source: no transition exceeds remaining headroom | PRODUCT-D1-BPA-FINANCE-ADJUSTMENTS | BP-FIN-CORRECTION-001 | BP-BLUEPRINT-0269-R06-AC-001 | `SPEC-CASE requirement-trace` |
| US-18.2 Correct a payment or published grade and request generic deletion | PRODUCT-D1-BPA-FINANCE-ADJUSTMENTS | BP-FIN-CORRECTION-001 | BP-BLUEPRINT-0489-R03-AC-001 | `SPEC-CASE requirement-trace` |
| US-18.4 Generation, disclosure, download/revocation and irreversible recipient behavior satisfy BP-EXPORT-001 | PRODUCT-D1-BPA-FINANCE-ADJUSTMENTS | BP-FIN-EXPORT-001 | BP-FIN-EXPORT-AC-001 | `SPEC-CASE requirement-trace` |
| US-18.4 A filtered paginated view and export for the same as-of cohort agree exactly by currency | PRODUCT-D1-BPA-FINANCE-ADJUSTMENTS | BP-FIN-EXPORT-001 | BP-BLUEPRINT-0274-R02-AC-001 | `SPEC-CASE requirement-trace` |
| US-18.4 A finance role or sponsor cannot read a sibling school payer history | PRODUCT-D1-BPA-FINANCE-ADJUSTMENTS | BP-FIN-EXPORT-001 | BP-BLUEPRINT-0275-R02-AC-001 | `SPEC-CASE requirement-trace` |
| US-18.1 Duplicate/replayed recording, reused receipt or bank references, wrong payer/learner/school/currency, stale invoice | PRODUCT-D1-BPA-FINANCE-ADJUSTMENTS | BP-FIN-MANUAL-SETTLEMENT-001 | BP-FIN-MANUAL-SETTLEMENT-AC-001 | `SPEC-CASE requirement-trace` |
| US-18.1 Creating an invoice must not mark settlement or imply refund approval | PRODUCT-D1-BPA-FINANCE-ADJUSTMENTS | BP-FIN-MANUAL-SETTLEMENT-001 | BP-BLUEPRINT-0057-R01-AC-001 | `SPEC-CASE requirement-trace` |
| US-18.1 A declared finance parent, installed route or provider SDK must not enable invoicing, manual settlement, penalties | PRODUCT-D1-BPA-FINANCE-ADJUSTMENTS | BP-FIN-MANUAL-SETTLEMENT-001 | BP-BLUEPRINT-0247-R02-AC-001 | `SPEC-CASE requirement-trace` |
| US-18.1 Record cash and bank evidence under separate reference namespaces | PRODUCT-D1-BPA-FINANCE-ADJUSTMENTS | BP-FIN-MANUAL-SETTLEMENT-001 | BP-BLUEPRINT-0258-R01-AC-001 | `SPEC-CASE requirement-trace` |
| US-18.1 Two concurrent submissions reuse the same bank reference and two corrections compete for remaining value: at most one | PRODUCT-D1-BPA-FINANCE-ADJUSTMENTS | BP-FIN-MANUAL-SETTLEMENT-001 | BP-BLUEPRINT-0259-R01-AC-001 | `SPEC-CASE requirement-trace` |
| US-18.1 An SMS, STK/USSD screen or browser redirect cannot mark settlement | PRODUCT-D1-BPA-FINANCE-ADJUSTMENTS | BP-FIN-MANUAL-SETTLEMENT-001 | BP-BLUEPRINT-0344-R01-AC-001 | `SPEC-CASE requirement-trace` |
| US-18.1 Lose provider response for a contribution, then retry and send a manual receipt | PRODUCT-D1-BPA-FINANCE-ADJUSTMENTS | BP-FIN-MANUAL-SETTLEMENT-001 | BP-BLUEPRINT-0710-R03-AC-001 | `SPEC-CASE requirement-trace` |
| US-18.3 Scope/filter/source version, row currency, completeness and estimates reconcile to the same authoritative cohort under | PRODUCT-D1-BPA-FINANCE-ADJUSTMENTS | BP-FIN-VIEW-001 | BP-FIN-VIEW-AC-001 | `SPEC-CASE requirement-trace` |
| US-18.3 A payer with settled, pending, disputed and indeterminate amounts receives a complete currency-grouped as-of projection | PRODUCT-D1-BPA-FINANCE-ADJUSTMENTS | BP-FIN-VIEW-001 | BP-BLUEPRINT-0249-R02-AC-001 | `SPEC-CASE requirement-trace` |
| US-18.3 A filtered paginated view and export for the same as-of cohort agree exactly by currency | PRODUCT-D1-BPA-FINANCE-ADJUSTMENTS | BP-FIN-VIEW-001 | BP-BLUEPRINT-0274-R01-AC-001 | `SPEC-CASE requirement-trace` |
| US-18.3 A finance role or sponsor cannot read a sibling school payer history | PRODUCT-D1-BPA-FINANCE-ADJUSTMENTS | BP-FIN-VIEW-001 | BP-BLUEPRINT-0275-R01-AC-001 | `SPEC-CASE requirement-trace` |
| US-18.3 Issue an obligation from an approved fee version, record distinct authenticated/manual settlement | PRODUCT-D1-BPA-FINANCE-ADJUSTMENTS | BP-FIN-VIEW-001 | BP-BLUEPRINT-0476-FRESH012-AC-001 | `SPEC-CASE requirement-trace` |
| US-18.4 A fee receipt cannot auto-post an external ledger or claim tax deductibility | PRODUCT-D1-BPA-FINANCE-ADJUSTMENTS | BP-FINANCE-ACCOUNTING-EXPORT-001 | BP-FINANCE-ACCOUNTING-EXPORT-AC-001 | `SPEC-CASE requirement-trace` |
| US-18.5 Absent threshold policy never auto-approves a refund | PRODUCT-D1-BPA-FINANCE-ADJUSTMENTS | BP-FINANCE-APPROVAL-POLICY-001 | BP-FINANCE-APPROVAL-POLICY-AC-001 | `SPEC-CASE requirement-trace` |
| US-18.6 Non-response and late payment never create a risk score or deny health/education access | PRODUCT-D1-BPA-FINANCE-ADJUSTMENTS | BP-FINANCE-DEBT-ACTION-001 | BP-FINANCE-DEBT-ACTION-AC-001 | `SPEC-CASE requirement-trace` |
| US-18.6 A proposal or silence cannot create agreement | PRODUCT-D1-BPA-FINANCE-ADJUSTMENTS | BP-FINANCE-PAYMENT-PLAN-001 | BP-FINANCE-PAYMENT-PLAN-AC-001 | `SPEC-CASE requirement-trace` |
| US-18.8 The acceptance matrix must detect duplicate cohorts, wrong scope, callback forgery, allocation/refund races | PRODUCT-D1-BPA-FINANCE-ADJUSTMENTS | BP-FINANCE-VERIFICATION-001 | BP-FINANCE-VERIFICATION-AC-001 | `SPEC-CASE requirement-trace` |
| US-18.7 Standing, timing, reviewer separation, evidence, notice and resulting correction are explicit and auditable | PRODUCT-D2-BPA-FINANCE-ADJUSTMENTS | BP-AID-APPEAL-001 | BP-AID-APPEAL-AC-001 | `JEST-CASE backend/src/common/graph-finance-adjustments-policy-helper.spec.ts::FinanceAdjustments policy helper BP-AID-APPEAL-AC-001 standing, timing, reviewer separation, evidence, notice` |
| US-18.7 Submitting sensitive evidence neither grants an award nor renews it | PRODUCT-D2-BPA-FINANCE-ADJUSTMENTS | BP-AID-APPEAL-001 | BP-BLUEPRINT-0272-R03-AC-001 | `JEST-CASE backend/src/common/graph-finance-adjustments-policy-helper.spec.ts::FinanceAdjustments policy helper BP-BLUEPRINT-0272-R03-AC-001 submitting sensitive evidence neither grants an award nor renews it` |
| US-18.7 Duplicate, late, inaccessible, sensitive-data, identity and response-loss cases create one application | PRODUCT-D2-BPA-FINANCE-ADJUSTMENTS | BP-AID-APPLICATION-001 | BP-AID-APPLICATION-AC-001 | `JEST-CASE backend/src/common/graph-finance-adjustments-policy-helper.spec.ts::FinanceAdjustments policy helper BP-AID-APPLICATION-AC-001 duplicate, late, inaccessible, sensitive-data, identity` |
| US-18.7 Submitting sensitive evidence neither grants an award nor renews it | PRODUCT-D2-BPA-FINANCE-ADJUSTMENTS | BP-AID-APPLICATION-001 | BP-BLUEPRINT-0272-R01-AC-001 | `JEST-CASE backend/src/common/graph-finance-adjustments-policy-helper.spec.ts::FinanceAdjustments policy helper BP-BLUEPRINT-0272-R01-AC-001 submitting sensitive evidence neither grants an award nor renews it` |
| US-18.7 Budget/concurrency, wrong obligation/currency, partial allocation, revocation | PRODUCT-D2-BPA-FINANCE-ADJUSTMENTS | BP-AID-CREDIT-001 | BP-AID-CREDIT-AC-001 | `JEST-CASE backend/src/common/graph-finance-adjustments-policy-helper.spec.ts::FinanceAdjustments policy helper BP-AID-CREDIT-AC-001 budget/concurrency, wrong obligation/currency, partial allocation` |
| US-18.7 An award creates neither payment success nor a mutable invoice balance | PRODUCT-D2-BPA-FINANCE-ADJUSTMENTS | BP-AID-CREDIT-001 | BP-BLUEPRINT-0273-R01-AC-001 | `JEST-CASE backend/src/common/graph-finance-adjustments-policy-helper.spec.ts::FinanceAdjustments policy helper BP-BLUEPRINT-0273-R01-AC-001 an award creates neither payment success nor a mutable invoice balance` |
| US-18.7 Opaque automation cannot decide | PRODUCT-D2-BPA-FINANCE-ADJUSTMENTS | BP-AID-DECISION-001 | BP-AID-DECISION-AC-001 | `JEST-CASE backend/src/common/graph-finance-adjustments-policy-helper.spec.ts::FinanceAdjustments policy helper BP-AID-DECISION-AC-001 opaque automation cannot decide` |
| US-18.7 Submitting sensitive evidence neither grants an award nor renews it | PRODUCT-D2-BPA-FINANCE-ADJUSTMENTS | BP-AID-DECISION-001 | BP-BLUEPRINT-0272-R02-AC-001 | `JEST-CASE backend/src/common/graph-finance-adjustments-policy-helper.spec.ts::FinanceAdjustments policy helper BP-BLUEPRINT-0272-R02-AC-001 submitting sensitive evidence neither grants an award nor renews it` |
| US-18.7 Eligibility inputs, authority, fairness, conflicts, notice/appeal, currency/accounting | PRODUCT-D2-BPA-FINANCE-ADJUSTMENTS | BP-AID-POLICY-001 | BP-AID-POLICY-AC-001 | `JEST-CASE backend/src/common/graph-finance-adjustments-policy-helper.spec.ts::FinanceAdjustments policy helper BP-AID-POLICY-AC-001 eligibility inputs, authority, fairness, conflicts, notice/appeal` |
| US-18.7 A funding programme without current eligibility, prohibited-proxy, appeal, currency | PRODUCT-D2-BPA-FINANCE-ADJUSTMENTS | BP-AID-POLICY-001 | BP-BLUEPRINT-0271-R01-AC-001 | `JEST-CASE backend/src/common/graph-finance-adjustments-policy-helper.spec.ts::FinanceAdjustments policy helper BP-BLUEPRINT-0271-R01-AC-001 a funding programme without current eligibility, prohibited-proxy` |
| US-18.2 Stale base, wrong source/currency, concurrent adjustment and response loss yield one balanced correction | PRODUCT-D2-BPA-FINANCE-ADJUSTMENTS | BP-FIN-CORRECTION-001 | BP-FIN-CORRECTION-AC-001 | `JEST-CASE backend/src/common/graph-finance-adjustments-policy-helper.spec.ts::FinanceAdjustments policy helper BP-FIN-CORRECTION-AC-001 stale base, wrong source/currency, concurrent adjustment` |
| US-18.2 Withdraw a learner with active memberships and settled/published history: only active operational memberships close | PRODUCT-D2-BPA-FINANCE-ADJUSTMENTS | BP-FIN-CORRECTION-001 | BP-BLUEPRINT-0034-R02-AC-001 | `JEST-CASE backend/src/common/graph-finance-adjustments-policy-helper.spec.ts::FinanceAdjustments policy helper BP-BLUEPRINT-0034-R02-AC-001 withdraw a learner with active memberships` |
| US-18.2 Change an invoice policy and process a refund: original invoice, settlement | PRODUCT-D2-BPA-FINANCE-ADJUSTMENTS | BP-FIN-CORRECTION-001 | BP-BLUEPRINT-0248-R01-AC-001 | `JEST-CASE backend/src/common/graph-finance-adjustments-policy-helper.spec.ts::FinanceAdjustments policy helper BP-BLUEPRINT-0248-R01-AC-001 change an invoice policy and process a refund: original invoice` |
| US-18.2 Correct a fee after an invoice is issued and partly settled: issue a linked credit/superseding fact | PRODUCT-D2-BPA-FINANCE-ADJUSTMENTS | BP-FIN-CORRECTION-001 | BP-BLUEPRINT-0256-R02-AC-001 | `JEST-CASE backend/src/common/graph-finance-adjustments-policy-helper.spec.ts::FinanceAdjustments policy helper BP-BLUEPRINT-0256-R02-AC-001 correct a fee after an invoice is issued` |
| US-18.2 Race refund, credit and reversal on one settled source: no transition exceeds remaining headroom | PRODUCT-D2-BPA-FINANCE-ADJUSTMENTS | BP-FIN-CORRECTION-001 | BP-BLUEPRINT-0269-R06-AC-001 | `JEST-CASE backend/src/common/graph-finance-adjustments-policy-helper.spec.ts::FinanceAdjustments policy helper BP-BLUEPRINT-0269-R06-AC-001 race refund, credit and reversal on one settled source: no transition` |
| US-18.2 Correct a payment or published grade and request generic deletion | PRODUCT-D2-BPA-FINANCE-ADJUSTMENTS | BP-FIN-CORRECTION-001 | BP-BLUEPRINT-0489-R03-AC-001 | `JEST-CASE backend/src/common/graph-finance-adjustments-policy-helper.spec.ts::FinanceAdjustments policy helper BP-BLUEPRINT-0489-R03-AC-001 correct a payment or published grade and request generic deletion` |
| US-18.4 Generation, disclosure, download/revocation and irreversible recipient behavior satisfy BP-EXPORT-001 | PRODUCT-D2-BPA-FINANCE-ADJUSTMENTS | BP-FIN-EXPORT-001 | BP-FIN-EXPORT-AC-001 | `JEST-CASE backend/src/common/graph-finance-adjustments-policy-helper.spec.ts::FinanceAdjustments policy helper BP-FIN-EXPORT-AC-001 generation, disclosure, download/revocation` |
| US-18.4 A filtered paginated view and export for the same as-of cohort agree exactly by currency | PRODUCT-D2-BPA-FINANCE-ADJUSTMENTS | BP-FIN-EXPORT-001 | BP-BLUEPRINT-0274-R02-AC-001 | `JEST-CASE backend/src/common/graph-finance-adjustments-policy-helper.spec.ts::FinanceAdjustments policy helper BP-BLUEPRINT-0274-R02-AC-001 a filtered paginated view and export for the same as-of cohort agree` |
| US-18.4 A finance role or sponsor cannot read a sibling school payer history | PRODUCT-D2-BPA-FINANCE-ADJUSTMENTS | BP-FIN-EXPORT-001 | BP-BLUEPRINT-0275-R02-AC-001 | `JEST-CASE backend/src/common/graph-finance-adjustments-policy-helper.spec.ts::FinanceAdjustments policy helper BP-BLUEPRINT-0275-R02-AC-001 a finance role or sponsor cannot read a sibling school payer history` |
| US-18.1 Duplicate/replayed recording, reused receipt or bank references, wrong payer/learner/school/currency, stale invoice | PRODUCT-D2-BPA-FINANCE-ADJUSTMENTS | BP-FIN-MANUAL-SETTLEMENT-001 | BP-FIN-MANUAL-SETTLEMENT-AC-001 | `JEST-CASE backend/src/common/graph-finance-adjustments-policy-helper.spec.ts::FinanceAdjustments policy helper BP-FIN-MANUAL-SETTLEMENT-AC-001 duplicate/replayed recording, reused receipt or bank references` |
| US-18.1 Creating an invoice must not mark settlement or imply refund approval | PRODUCT-D2-BPA-FINANCE-ADJUSTMENTS | BP-FIN-MANUAL-SETTLEMENT-001 | BP-BLUEPRINT-0057-R01-AC-001 | `JEST-CASE backend/src/common/graph-finance-adjustments-policy-helper.spec.ts::FinanceAdjustments policy helper BP-BLUEPRINT-0057-R01-AC-001 creating an invoice must not mark settlement or imply refund approval` |
| US-18.1 A declared finance parent, installed route or provider SDK must not enable invoicing, manual settlement, penalties | PRODUCT-D2-BPA-FINANCE-ADJUSTMENTS | BP-FIN-MANUAL-SETTLEMENT-001 | BP-BLUEPRINT-0247-R02-AC-001 | `JEST-CASE backend/src/common/graph-finance-adjustments-policy-helper.spec.ts::FinanceAdjustments policy helper BP-BLUEPRINT-0247-R02-AC-001 a declared finance parent, installed route` |
| US-18.1 Record cash and bank evidence under separate reference namespaces | PRODUCT-D2-BPA-FINANCE-ADJUSTMENTS | BP-FIN-MANUAL-SETTLEMENT-001 | BP-BLUEPRINT-0258-R01-AC-001 | `JEST-CASE backend/src/common/graph-finance-adjustments-policy-helper.spec.ts::FinanceAdjustments policy helper BP-BLUEPRINT-0258-R01-AC-001 record cash and bank evidence under separate reference namespaces` |
| US-18.1 Two concurrent submissions reuse the same bank reference and two corrections compete for remaining value: at most one | PRODUCT-D2-BPA-FINANCE-ADJUSTMENTS | BP-FIN-MANUAL-SETTLEMENT-001 | BP-BLUEPRINT-0259-R01-AC-001 | `JEST-CASE backend/src/common/graph-finance-adjustments-policy-helper.spec.ts::FinanceAdjustments policy helper BP-BLUEPRINT-0259-R01-AC-001 two concurrent submissions reuse the same bank reference` |
| US-18.1 An SMS, STK/USSD screen or browser redirect cannot mark settlement | PRODUCT-D2-BPA-FINANCE-ADJUSTMENTS | BP-FIN-MANUAL-SETTLEMENT-001 | BP-BLUEPRINT-0344-R01-AC-001 | `JEST-CASE backend/src/common/graph-finance-adjustments-policy-helper.spec.ts::FinanceAdjustments policy helper BP-BLUEPRINT-0344-R01-AC-001 an sms, stk/ussd screen or browser redirect cannot mark settlement` |
| US-18.1 Lose provider response for a contribution, then retry and send a manual receipt | PRODUCT-D2-BPA-FINANCE-ADJUSTMENTS | BP-FIN-MANUAL-SETTLEMENT-001 | BP-BLUEPRINT-0710-R03-AC-001 | `JEST-CASE backend/src/common/graph-finance-adjustments-policy-helper.spec.ts::FinanceAdjustments policy helper BP-BLUEPRINT-0710-R03-AC-001 lose provider response for a contribution, then retry` |
| US-18.3 Scope/filter/source version, row currency, completeness and estimates reconcile to the same authoritative cohort under | PRODUCT-D2-BPA-FINANCE-ADJUSTMENTS | BP-FIN-VIEW-001 | BP-FIN-VIEW-AC-001 | `JEST-CASE backend/src/common/graph-finance-adjustments-policy-helper.spec.ts::FinanceAdjustments policy helper BP-FIN-VIEW-AC-001 scope/filter/source version, row currency, completeness` |
| US-18.3 A payer with settled, pending, disputed and indeterminate amounts receives a complete currency-grouped as-of projection | PRODUCT-D2-BPA-FINANCE-ADJUSTMENTS | BP-FIN-VIEW-001 | BP-BLUEPRINT-0249-R02-AC-001 | `JEST-CASE backend/src/common/graph-finance-adjustments-policy-helper.spec.ts::FinanceAdjustments policy helper BP-BLUEPRINT-0249-R02-AC-001 a payer with settled, pending, disputed` |
| US-18.3 A filtered paginated view and export for the same as-of cohort agree exactly by currency | PRODUCT-D2-BPA-FINANCE-ADJUSTMENTS | BP-FIN-VIEW-001 | BP-BLUEPRINT-0274-R01-AC-001 | `JEST-CASE backend/src/common/graph-finance-adjustments-policy-helper.spec.ts::FinanceAdjustments policy helper BP-BLUEPRINT-0274-R01-AC-001 a filtered paginated view and export for the same as-of cohort agree` |
| US-18.3 A finance role or sponsor cannot read a sibling school payer history | PRODUCT-D2-BPA-FINANCE-ADJUSTMENTS | BP-FIN-VIEW-001 | BP-BLUEPRINT-0275-R01-AC-001 | `JEST-CASE backend/src/common/graph-finance-adjustments-policy-helper.spec.ts::FinanceAdjustments policy helper BP-BLUEPRINT-0275-R01-AC-001 a finance role or sponsor cannot read a sibling school payer history` |
| US-18.3 Issue an obligation from an approved fee version, record distinct authenticated/manual settlement | PRODUCT-D2-BPA-FINANCE-ADJUSTMENTS | BP-FIN-VIEW-001 | BP-BLUEPRINT-0476-FRESH012-AC-001 | `JEST-CASE backend/src/common/graph-finance-adjustments-policy-helper.spec.ts::FinanceAdjustments policy helper BP-BLUEPRINT-0476-FRESH012-AC-001 issue an obligation from an approved fee version` |
| US-18.4 A fee receipt cannot auto-post an external ledger or claim tax deductibility | PRODUCT-D2-BPA-FINANCE-ADJUSTMENTS | BP-FINANCE-ACCOUNTING-EXPORT-001 | BP-FINANCE-ACCOUNTING-EXPORT-AC-001 | `JEST-CASE backend/src/common/graph-finance-adjustments-policy-helper.spec.ts::FinanceAdjustments policy helper BP-FINANCE-ACCOUNTING-EXPORT-AC-001 a fee receipt cannot auto-post an external ledger` |
| US-18.5 Absent threshold policy never auto-approves a refund | PRODUCT-D2-BPA-FINANCE-ADJUSTMENTS | BP-FINANCE-APPROVAL-POLICY-001 | BP-FINANCE-APPROVAL-POLICY-AC-001 | `JEST-CASE backend/src/common/graph-finance-adjustments-policy-helper.spec.ts::FinanceAdjustments policy helper BP-FINANCE-APPROVAL-POLICY-AC-001 absent threshold policy never auto-approves a refund` |
| US-18.6 Non-response and late payment never create a risk score or deny health/education access | PRODUCT-D2-BPA-FINANCE-ADJUSTMENTS | BP-FINANCE-DEBT-ACTION-001 | BP-FINANCE-DEBT-ACTION-AC-001 | `JEST-CASE backend/src/common/graph-finance-adjustments-policy-helper.spec.ts::FinanceAdjustments policy helper BP-FINANCE-DEBT-ACTION-AC-001 non-response and late payment never create a risk score` |
| US-18.6 A proposal or silence cannot create agreement | PRODUCT-D2-BPA-FINANCE-ADJUSTMENTS | BP-FINANCE-PAYMENT-PLAN-001 | BP-FINANCE-PAYMENT-PLAN-AC-001 | `JEST-CASE backend/src/common/graph-finance-adjustments-policy-helper.spec.ts::FinanceAdjustments policy helper BP-FINANCE-PAYMENT-PLAN-AC-001 a proposal or silence cannot create agreement` |
| US-18.8 The acceptance matrix must detect duplicate cohorts, wrong scope, callback forgery, allocation/refund races | PRODUCT-D2-BPA-FINANCE-ADJUSTMENTS | BP-FINANCE-VERIFICATION-001 | BP-FINANCE-VERIFICATION-AC-001 | `JEST-CASE backend/src/common/graph-finance-adjustments-policy-helper.spec.ts::FinanceAdjustments policy helper BP-FINANCE-VERIFICATION-AC-001 the acceptance matrix must detect duplicate cohorts, wrong scope` |
| US-18.7 Standing, timing, reviewer separation, evidence, notice and resulting correction are explicit and auditable | PRODUCT-D3-BPA-FINANCE-ADJUSTMENTS | BP-AID-APPEAL-001 | BP-AID-APPEAL-AC-001 | `JEST-CASE backend/src/finance/finance-reconciliation.controller.spec.ts::FinanceAdjustments D3 server primitive BP-AID-APPEAL-AC-001 standing, timing, reviewer separation, evidence, notice` |
| US-18.7 Submitting sensitive evidence neither grants an award nor renews it | PRODUCT-D3-BPA-FINANCE-ADJUSTMENTS | BP-AID-APPEAL-001 | BP-BLUEPRINT-0272-R03-AC-001 | `JEST-CASE backend/src/finance/finance-reconciliation.controller.spec.ts::FinanceAdjustments D3 server primitive BP-BLUEPRINT-0272-R03-AC-001 submitting sensitive evidence neither grants an award nor renews it` |
| US-18.7 Duplicate, late, inaccessible, sensitive-data, identity and response-loss cases create one application | PRODUCT-D3-BPA-FINANCE-ADJUSTMENTS | BP-AID-APPLICATION-001 | BP-AID-APPLICATION-AC-001 | `JEST-CASE backend/src/finance/finance-student-fees.controller.spec.ts::FinanceAdjustments D3 server primitive BP-AID-APPLICATION-AC-001 duplicate, late, inaccessible, sensitive-data, identity` |
| US-18.7 Submitting sensitive evidence neither grants an award nor renews it | PRODUCT-D3-BPA-FINANCE-ADJUSTMENTS | BP-AID-APPLICATION-001 | BP-BLUEPRINT-0272-R01-AC-001 | `JEST-CASE backend/src/finance/finance-student-fees.controller.spec.ts::FinanceAdjustments D3 server primitive BP-BLUEPRINT-0272-R01-AC-001 submitting sensitive evidence neither grants an award nor renews it` |
| US-18.7 Budget/concurrency, wrong obligation/currency, partial allocation, revocation | PRODUCT-D3-BPA-FINANCE-ADJUSTMENTS | BP-AID-CREDIT-001 | BP-AID-CREDIT-AC-001 | `JEST-CASE backend/src/finance/credit-note-redemption.controller.spec.ts::FinanceAdjustments D3 server primitive BP-AID-CREDIT-AC-001 budget/concurrency, wrong obligation/currency, partial allocation` |
| US-18.7 An award creates neither payment success nor a mutable invoice balance | PRODUCT-D3-BPA-FINANCE-ADJUSTMENTS | BP-AID-CREDIT-001 | BP-BLUEPRINT-0273-R01-AC-001 | `JEST-CASE backend/src/finance/credit-note-redemption.controller.spec.ts::FinanceAdjustments D3 server primitive BP-BLUEPRINT-0273-R01-AC-001 an award creates neither payment success nor a mutable invoice balance` |
| US-18.7 Opaque automation cannot decide | PRODUCT-D3-BPA-FINANCE-ADJUSTMENTS | BP-AID-DECISION-001 | BP-AID-DECISION-AC-001 | `JEST-CASE backend/src/finance/finance-invoice-actions.controller.spec.ts::FinanceAdjustments D3 server primitive BP-AID-DECISION-AC-001 opaque automation cannot decide` |
| US-18.7 Submitting sensitive evidence neither grants an award nor renews it | PRODUCT-D3-BPA-FINANCE-ADJUSTMENTS | BP-AID-DECISION-001 | BP-BLUEPRINT-0272-R02-AC-001 | `JEST-CASE backend/src/finance/finance-invoice-actions.controller.spec.ts::FinanceAdjustments D3 server primitive BP-BLUEPRINT-0272-R02-AC-001 submitting sensitive evidence neither grants an award nor renews it` |
| US-18.7 Eligibility inputs, authority, fairness, conflicts, notice/appeal, currency/accounting | PRODUCT-D3-BPA-FINANCE-ADJUSTMENTS | BP-AID-POLICY-001 | BP-AID-POLICY-AC-001 | `JEST-CASE backend/src/finance/finance-student-fees.controller.spec.ts::FinanceAdjustments D3 server primitive BP-AID-POLICY-AC-001 eligibility inputs, authority, fairness, conflicts, notice/appeal` |
| US-18.7 A funding programme without current eligibility, prohibited-proxy, appeal, currency | PRODUCT-D3-BPA-FINANCE-ADJUSTMENTS | BP-AID-POLICY-001 | BP-BLUEPRINT-0271-R01-AC-001 | `JEST-CASE backend/src/finance/finance-student-fees.controller.spec.ts::FinanceAdjustments D3 server primitive BP-BLUEPRINT-0271-R01-AC-001 a funding programme without current eligibility, prohibited-proxy` |
| US-18.2 Stale base, wrong source/currency, concurrent adjustment and response loss yield one balanced correction | PRODUCT-D3-BPA-FINANCE-ADJUSTMENTS | BP-FIN-CORRECTION-001 | BP-FIN-CORRECTION-AC-001 | `JEST-CASE backend/src/finance/finance-payments-extra.controller.spec.ts::FinanceAdjustments D3 server primitive BP-FIN-CORRECTION-AC-001 stale base, wrong source/currency, concurrent adjustment` |
| US-18.2 Withdraw a learner with active memberships and settled/published history: only active operational memberships close | PRODUCT-D3-BPA-FINANCE-ADJUSTMENTS | BP-FIN-CORRECTION-001 | BP-BLUEPRINT-0034-R02-AC-001 | `JEST-CASE backend/src/finance/finance-payments-extra.controller.spec.ts::FinanceAdjustments D3 server primitive BP-BLUEPRINT-0034-R02-AC-001 withdraw a learner with active memberships` |
| US-18.2 Change an invoice policy and process a refund: original invoice, settlement | PRODUCT-D3-BPA-FINANCE-ADJUSTMENTS | BP-FIN-CORRECTION-001 | BP-BLUEPRINT-0248-R01-AC-001 | `JEST-CASE backend/src/finance/finance-payments-extra.controller.spec.ts::FinanceAdjustments D3 server primitive BP-BLUEPRINT-0248-R01-AC-001 change an invoice policy and process a refund: original invoice` |
| US-18.2 Correct a fee after an invoice is issued and partly settled: issue a linked credit/superseding fact | PRODUCT-D3-BPA-FINANCE-ADJUSTMENTS | BP-FIN-CORRECTION-001 | BP-BLUEPRINT-0256-R02-AC-001 | `JEST-CASE backend/src/finance/finance-payments-extra.controller.spec.ts::FinanceAdjustments D3 server primitive BP-BLUEPRINT-0256-R02-AC-001 correct a fee after an invoice is issued` |
| US-18.2 Race refund, credit and reversal on one settled source: no transition exceeds remaining headroom | PRODUCT-D3-BPA-FINANCE-ADJUSTMENTS | BP-FIN-CORRECTION-001 | BP-BLUEPRINT-0269-R06-AC-001 | `JEST-CASE backend/src/finance/finance-payments-extra.controller.spec.ts::FinanceAdjustments D3 server primitive BP-BLUEPRINT-0269-R06-AC-001 race refund, credit and reversal on one settled source: no transition` |
| US-18.2 Correct a payment or published grade and request generic deletion | PRODUCT-D3-BPA-FINANCE-ADJUSTMENTS | BP-FIN-CORRECTION-001 | BP-BLUEPRINT-0489-R03-AC-001 | `JEST-CASE backend/src/finance/finance-payments-extra.controller.spec.ts::FinanceAdjustments D3 server primitive BP-BLUEPRINT-0489-R03-AC-001 correct a payment or published grade and request generic deletion` |
| US-18.4 Generation, disclosure, download/revocation and irreversible recipient behavior satisfy BP-EXPORT-001 | PRODUCT-D3-BPA-FINANCE-ADJUSTMENTS | BP-FIN-EXPORT-001 | BP-FIN-EXPORT-AC-001 | `JEST-CASE backend/src/finance/dto/finance-report-export-query.dto.spec.ts::FinanceAdjustments D3 server primitive BP-FIN-EXPORT-AC-001 generation, disclosure, download/revocation` |
| US-18.4 A filtered paginated view and export for the same as-of cohort agree exactly by currency | PRODUCT-D3-BPA-FINANCE-ADJUSTMENTS | BP-FIN-EXPORT-001 | BP-BLUEPRINT-0274-R02-AC-001 | `JEST-CASE backend/src/finance/dto/finance-report-export-query.dto.spec.ts::FinanceAdjustments D3 server primitive BP-BLUEPRINT-0274-R02-AC-001 a filtered paginated view and export for the same as-of cohort agree` |
| US-18.4 A finance role or sponsor cannot read a sibling school payer history | PRODUCT-D3-BPA-FINANCE-ADJUSTMENTS | BP-FIN-EXPORT-001 | BP-BLUEPRINT-0275-R02-AC-001 | `JEST-CASE backend/src/finance/dto/finance-report-export-query.dto.spec.ts::FinanceAdjustments D3 server primitive BP-BLUEPRINT-0275-R02-AC-001 a finance role or sponsor cannot read a sibling school payer history` |
| US-18.1 Duplicate/replayed recording, reused receipt or bank references, wrong payer/learner/school/currency, stale invoice | PRODUCT-D3-BPA-FINANCE-ADJUSTMENTS | BP-FIN-MANUAL-SETTLEMENT-001 | BP-FIN-MANUAL-SETTLEMENT-AC-001 | `JEST-CASE backend/src/finance/finance-payments.controller.spec.ts::FinanceAdjustments D3 server primitive BP-FIN-MANUAL-SETTLEMENT-AC-001 duplicate/replayed recording, reused receipt or bank references` |
| US-18.1 Creating an invoice must not mark settlement or imply refund approval | PRODUCT-D3-BPA-FINANCE-ADJUSTMENTS | BP-FIN-MANUAL-SETTLEMENT-001 | BP-BLUEPRINT-0057-R01-AC-001 | `JEST-CASE backend/src/finance/finance-payments.controller.spec.ts::FinanceAdjustments D3 server primitive BP-BLUEPRINT-0057-R01-AC-001 creating an invoice must not mark settlement or imply refund approval` |
| US-18.1 A declared finance parent, installed route or provider SDK must not enable invoicing, manual settlement, penalties | PRODUCT-D3-BPA-FINANCE-ADJUSTMENTS | BP-FIN-MANUAL-SETTLEMENT-001 | BP-BLUEPRINT-0247-R02-AC-001 | `JEST-CASE backend/src/finance/finance-payments.controller.spec.ts::FinanceAdjustments D3 server primitive BP-BLUEPRINT-0247-R02-AC-001 a declared finance parent, installed route` |
| US-18.1 Record cash and bank evidence under separate reference namespaces | PRODUCT-D3-BPA-FINANCE-ADJUSTMENTS | BP-FIN-MANUAL-SETTLEMENT-001 | BP-BLUEPRINT-0258-R01-AC-001 | `JEST-CASE backend/src/finance/finance-payments.controller.spec.ts::FinanceAdjustments D3 server primitive BP-BLUEPRINT-0258-R01-AC-001 record cash and bank evidence under separate reference namespaces` |
| US-18.1 Two concurrent submissions reuse the same bank reference and two corrections compete for remaining value: at most one | PRODUCT-D3-BPA-FINANCE-ADJUSTMENTS | BP-FIN-MANUAL-SETTLEMENT-001 | BP-BLUEPRINT-0259-R01-AC-001 | `JEST-CASE backend/src/finance/finance-payments.controller.spec.ts::FinanceAdjustments D3 server primitive BP-BLUEPRINT-0259-R01-AC-001 two concurrent submissions reuse the same bank reference` |
| US-18.1 An SMS, STK/USSD screen or browser redirect cannot mark settlement | PRODUCT-D3-BPA-FINANCE-ADJUSTMENTS | BP-FIN-MANUAL-SETTLEMENT-001 | BP-BLUEPRINT-0344-R01-AC-001 | `JEST-CASE backend/src/finance/finance-payments.controller.spec.ts::FinanceAdjustments D3 server primitive BP-BLUEPRINT-0344-R01-AC-001 an sms, stk/ussd screen or browser redirect cannot mark settlement` |
| US-18.1 Lose provider response for a contribution, then retry and send a manual receipt | PRODUCT-D3-BPA-FINANCE-ADJUSTMENTS | BP-FIN-MANUAL-SETTLEMENT-001 | BP-BLUEPRINT-0710-R03-AC-001 | `JEST-CASE backend/src/finance/finance-payments.controller.spec.ts::FinanceAdjustments D3 server primitive BP-BLUEPRINT-0710-R03-AC-001 lose provider response for a contribution, then retry` |
| US-18.3 Scope/filter/source version, row currency, completeness and estimates reconcile to the same authoritative cohort under | PRODUCT-D3-BPA-FINANCE-ADJUSTMENTS | BP-FIN-VIEW-001 | BP-FIN-VIEW-AC-001 | `JEST-CASE backend/src/finance/finance-analytics.controller.spec.ts::FinanceAdjustments D3 server primitive BP-FIN-VIEW-AC-001 scope/filter/source version, row currency, completeness` |
| US-18.3 A payer with settled, pending, disputed and indeterminate amounts receives a complete currency-grouped as-of projection | PRODUCT-D3-BPA-FINANCE-ADJUSTMENTS | BP-FIN-VIEW-001 | BP-BLUEPRINT-0249-R02-AC-001 | `JEST-CASE backend/src/finance/finance-analytics.controller.spec.ts::FinanceAdjustments D3 server primitive BP-BLUEPRINT-0249-R02-AC-001 a payer with settled, pending, disputed` |
| US-18.3 A filtered paginated view and export for the same as-of cohort agree exactly by currency | PRODUCT-D3-BPA-FINANCE-ADJUSTMENTS | BP-FIN-VIEW-001 | BP-BLUEPRINT-0274-R01-AC-001 | `JEST-CASE backend/src/finance/finance-analytics.controller.spec.ts::FinanceAdjustments D3 server primitive BP-BLUEPRINT-0274-R01-AC-001 a filtered paginated view and export for the same as-of cohort agree` |
| US-18.3 A finance role or sponsor cannot read a sibling school payer history | PRODUCT-D3-BPA-FINANCE-ADJUSTMENTS | BP-FIN-VIEW-001 | BP-BLUEPRINT-0275-R01-AC-001 | `JEST-CASE backend/src/finance/finance-analytics.controller.spec.ts::FinanceAdjustments D3 server primitive BP-BLUEPRINT-0275-R01-AC-001 a finance role or sponsor cannot read a sibling school payer history` |
| US-18.3 Issue an obligation from an approved fee version, record distinct authenticated/manual settlement | PRODUCT-D3-BPA-FINANCE-ADJUSTMENTS | BP-FIN-VIEW-001 | BP-BLUEPRINT-0476-FRESH012-AC-001 | `JEST-CASE backend/src/finance/finance-analytics.controller.spec.ts::FinanceAdjustments D3 server primitive BP-BLUEPRINT-0476-FRESH012-AC-001 issue an obligation from an approved fee version` |
| US-18.4 A fee receipt cannot auto-post an external ledger or claim tax deductibility | PRODUCT-D3-BPA-FINANCE-ADJUSTMENTS | BP-FINANCE-ACCOUNTING-EXPORT-001 | BP-FINANCE-ACCOUNTING-EXPORT-AC-001 | `JEST-CASE backend/src/finance/finance-reports.controller.spec.ts::FinanceAdjustments D3 server primitive BP-FINANCE-ACCOUNTING-EXPORT-AC-001 a fee receipt cannot auto-post an external ledger` |
| US-18.5 Absent threshold policy never auto-approves a refund | PRODUCT-D3-BPA-FINANCE-ADJUSTMENTS | BP-FINANCE-APPROVAL-POLICY-001 | BP-FINANCE-APPROVAL-POLICY-AC-001 | `JEST-CASE backend/src/finance/refunds.service.spec.ts::FinanceAdjustments D3 server primitive BP-FINANCE-APPROVAL-POLICY-AC-001 absent threshold policy never auto-approves a refund` |
| US-18.6 Non-response and late payment never create a risk score or deny health/education access | PRODUCT-D3-BPA-FINANCE-ADJUSTMENTS | BP-FINANCE-DEBT-ACTION-001 | BP-FINANCE-DEBT-ACTION-AC-001 | `JEST-CASE backend/src/finance/finance-fee-reminders.controller.spec.ts::FinanceAdjustments D3 server primitive BP-FINANCE-DEBT-ACTION-AC-001 non-response and late payment never create a risk score` |
| US-18.6 A proposal or silence cannot create agreement | PRODUCT-D3-BPA-FINANCE-ADJUSTMENTS | BP-FINANCE-PAYMENT-PLAN-001 | BP-FINANCE-PAYMENT-PLAN-AC-001 | `JEST-CASE backend/src/finance/dto/create-payment-plan.dto.spec.ts::FinanceAdjustments D3 server primitive BP-FINANCE-PAYMENT-PLAN-AC-001 a proposal or silence cannot create agreement` |
| US-18.8 The acceptance matrix must detect duplicate cohorts, wrong scope, callback forgery, allocation/refund races | PRODUCT-D3-BPA-FINANCE-ADJUSTMENTS | BP-FINANCE-VERIFICATION-001 | BP-FINANCE-VERIFICATION-AC-001 | `JEST-CASE backend/src/finance/delayed-provider-settlement-headroom.spec.ts::FinanceAdjustments D3 server primitive BP-FINANCE-VERIFICATION-AC-001 the acceptance matrix must detect duplicate cohorts, wrong scope` |
| US-18.7 Standing, timing, reviewer separation, evidence, notice and resulting correction are explicit and auditable | PRODUCT-D4-BPA-FINANCE-ADJUSTMENTS | BP-AID-APPEAL-001 | BP-AID-APPEAL-AC-001 | `JEST-CASE backend/src/finance/reconciliation.service.spec.ts::FinanceAdjustments D4 joined journey BP-AID-APPEAL-AC-001 standing, timing, reviewer separation, evidence, notice` |
| US-18.7 Submitting sensitive evidence neither grants an award nor renews it | PRODUCT-D4-BPA-FINANCE-ADJUSTMENTS | BP-AID-APPEAL-001 | BP-BLUEPRINT-0272-R03-AC-001 | `JEST-CASE backend/src/finance/reconciliation.service.spec.ts::FinanceAdjustments D4 joined journey BP-BLUEPRINT-0272-R03-AC-001 submitting sensitive evidence neither grants an award nor renews it` |
| US-18.7 Duplicate, late, inaccessible, sensitive-data, identity and response-loss cases create one application | PRODUCT-D4-BPA-FINANCE-ADJUSTMENTS | BP-AID-APPLICATION-001 | BP-AID-APPLICATION-AC-001 | `JEST-CASE backend/src/finance/invoices.service.spec.ts::FinanceAdjustments D4 joined journey BP-AID-APPLICATION-AC-001 duplicate, late, inaccessible, sensitive-data, identity` |
| US-18.7 Submitting sensitive evidence neither grants an award nor renews it | PRODUCT-D4-BPA-FINANCE-ADJUSTMENTS | BP-AID-APPLICATION-001 | BP-BLUEPRINT-0272-R01-AC-001 | `JEST-CASE backend/src/finance/invoices.service.spec.ts::FinanceAdjustments D4 joined journey BP-BLUEPRINT-0272-R01-AC-001 submitting sensitive evidence neither grants an award nor renews it` |
| US-18.7 Budget/concurrency, wrong obligation/currency, partial allocation, revocation | PRODUCT-D4-BPA-FINANCE-ADJUSTMENTS | BP-AID-CREDIT-001 | BP-AID-CREDIT-AC-001 | `JEST-CASE backend/src/finance/credit-overcredit-guard.spec.ts::FinanceAdjustments D4 joined journey BP-AID-CREDIT-AC-001 budget/concurrency, wrong obligation/currency, partial allocation` |
| US-18.7 An award creates neither payment success nor a mutable invoice balance | PRODUCT-D4-BPA-FINANCE-ADJUSTMENTS | BP-AID-CREDIT-001 | BP-BLUEPRINT-0273-R01-AC-001 | `JEST-CASE backend/src/finance/credit-overcredit-guard.spec.ts::FinanceAdjustments D4 joined journey BP-BLUEPRINT-0273-R01-AC-001 an award creates neither payment success nor a mutable invoice balance` |
| US-18.7 Opaque automation cannot decide | PRODUCT-D4-BPA-FINANCE-ADJUSTMENTS | BP-AID-DECISION-001 | BP-AID-DECISION-AC-001 | `JEST-CASE backend/src/finance/invoices.service.spec.ts::FinanceAdjustments D4 joined journey BP-AID-DECISION-AC-001 opaque automation cannot decide` |
| US-18.7 Submitting sensitive evidence neither grants an award nor renews it | PRODUCT-D4-BPA-FINANCE-ADJUSTMENTS | BP-AID-DECISION-001 | BP-BLUEPRINT-0272-R02-AC-001 | `JEST-CASE backend/src/finance/invoices.service.spec.ts::FinanceAdjustments D4 joined journey BP-BLUEPRINT-0272-R02-AC-001 submitting sensitive evidence neither grants an award nor renews it` |
| US-18.7 Eligibility inputs, authority, fairness, conflicts, notice/appeal, currency/accounting | PRODUCT-D4-BPA-FINANCE-ADJUSTMENTS | BP-AID-POLICY-001 | BP-AID-POLICY-AC-001 | `JEST-CASE backend/src/finance/fee-structures.service.spec.ts::FinanceAdjustments D4 joined journey BP-AID-POLICY-AC-001 eligibility inputs, authority, fairness, conflicts, notice/appeal` |
| US-18.7 A funding programme without current eligibility, prohibited-proxy, appeal, currency | PRODUCT-D4-BPA-FINANCE-ADJUSTMENTS | BP-AID-POLICY-001 | BP-BLUEPRINT-0271-R01-AC-001 | `JEST-CASE backend/src/finance/fee-structures.service.spec.ts::FinanceAdjustments D4 joined journey BP-BLUEPRINT-0271-R01-AC-001 a funding programme without current eligibility, prohibited-proxy` |
| US-18.2 Stale base, wrong source/currency, concurrent adjustment and response loss yield one balanced correction | PRODUCT-D4-BPA-FINANCE-ADJUSTMENTS | BP-FIN-CORRECTION-001 | BP-FIN-CORRECTION-AC-001 | `JEST-CASE backend/src/finance/payment-recredit.spec.ts::FinanceAdjustments D4 joined journey BP-FIN-CORRECTION-AC-001 stale base, wrong source/currency, concurrent adjustment` |
| US-18.2 Withdraw a learner with active memberships and settled/published history: only active operational memberships close | PRODUCT-D4-BPA-FINANCE-ADJUSTMENTS | BP-FIN-CORRECTION-001 | BP-BLUEPRINT-0034-R02-AC-001 | `JEST-CASE backend/src/finance/payment-recredit.spec.ts::FinanceAdjustments D4 joined journey BP-BLUEPRINT-0034-R02-AC-001 withdraw a learner with active memberships` |
| US-18.2 Change an invoice policy and process a refund: original invoice, settlement | PRODUCT-D4-BPA-FINANCE-ADJUSTMENTS | BP-FIN-CORRECTION-001 | BP-BLUEPRINT-0248-R01-AC-001 | `JEST-CASE backend/src/finance/payment-recredit.spec.ts::FinanceAdjustments D4 joined journey BP-BLUEPRINT-0248-R01-AC-001 change an invoice policy and process a refund: original invoice` |
| US-18.2 Correct a fee after an invoice is issued and partly settled: issue a linked credit/superseding fact | PRODUCT-D4-BPA-FINANCE-ADJUSTMENTS | BP-FIN-CORRECTION-001 | BP-BLUEPRINT-0256-R02-AC-001 | `JEST-CASE backend/src/finance/payment-recredit.spec.ts::FinanceAdjustments D4 joined journey BP-BLUEPRINT-0256-R02-AC-001 correct a fee after an invoice is issued` |
| US-18.2 Race refund, credit and reversal on one settled source: no transition exceeds remaining headroom | PRODUCT-D4-BPA-FINANCE-ADJUSTMENTS | BP-FIN-CORRECTION-001 | BP-BLUEPRINT-0269-R06-AC-001 | `JEST-CASE backend/src/finance/payment-recredit.spec.ts::FinanceAdjustments D4 joined journey BP-BLUEPRINT-0269-R06-AC-001 race refund, credit and reversal on one settled source: no transition` |
| US-18.2 Correct a payment or published grade and request generic deletion | PRODUCT-D4-BPA-FINANCE-ADJUSTMENTS | BP-FIN-CORRECTION-001 | BP-BLUEPRINT-0489-R03-AC-001 | `JEST-CASE backend/src/finance/payment-recredit.spec.ts::FinanceAdjustments D4 joined journey BP-BLUEPRINT-0489-R03-AC-001 correct a payment or published grade and request generic deletion` |
| US-18.4 Generation, disclosure, download/revocation and irreversible recipient behavior satisfy BP-EXPORT-001 | PRODUCT-D4-BPA-FINANCE-ADJUSTMENTS | BP-FIN-EXPORT-001 | BP-FIN-EXPORT-AC-001 | `JEST-CASE backend/src/finance/payments-export-generation.helper.spec.ts::FinanceAdjustments D4 joined journey BP-FIN-EXPORT-AC-001 generation, disclosure, download/revocation` |
| US-18.4 A filtered paginated view and export for the same as-of cohort agree exactly by currency | PRODUCT-D4-BPA-FINANCE-ADJUSTMENTS | BP-FIN-EXPORT-001 | BP-BLUEPRINT-0274-R02-AC-001 | `JEST-CASE backend/src/finance/payments-export-generation.helper.spec.ts::FinanceAdjustments D4 joined journey BP-BLUEPRINT-0274-R02-AC-001 a filtered paginated view and export for the same as-of cohort agree` |
| US-18.4 A finance role or sponsor cannot read a sibling school payer history | PRODUCT-D4-BPA-FINANCE-ADJUSTMENTS | BP-FIN-EXPORT-001 | BP-BLUEPRINT-0275-R02-AC-001 | `JEST-CASE backend/src/finance/payments-export-generation.helper.spec.ts::FinanceAdjustments D4 joined journey BP-BLUEPRINT-0275-R02-AC-001 a finance role or sponsor cannot read a sibling school payer history` |
| US-18.1 Duplicate/replayed recording, reused receipt or bank references, wrong payer/learner/school/currency, stale invoice | PRODUCT-D4-BPA-FINANCE-ADJUSTMENTS | BP-FIN-MANUAL-SETTLEMENT-001 | BP-FIN-MANUAL-SETTLEMENT-AC-001 | `JEST-CASE backend/src/finance/payments.service.spec.ts::FinanceAdjustments D4 joined journey BP-FIN-MANUAL-SETTLEMENT-AC-001 duplicate/replayed recording, reused receipt or bank references` |
| US-18.1 Creating an invoice must not mark settlement or imply refund approval | PRODUCT-D4-BPA-FINANCE-ADJUSTMENTS | BP-FIN-MANUAL-SETTLEMENT-001 | BP-BLUEPRINT-0057-R01-AC-001 | `JEST-CASE backend/src/finance/payments.service.spec.ts::FinanceAdjustments D4 joined journey BP-BLUEPRINT-0057-R01-AC-001 creating an invoice must not mark settlement or imply refund approval` |
| US-18.1 A declared finance parent, installed route or provider SDK must not enable invoicing, manual settlement, penalties | PRODUCT-D4-BPA-FINANCE-ADJUSTMENTS | BP-FIN-MANUAL-SETTLEMENT-001 | BP-BLUEPRINT-0247-R02-AC-001 | `JEST-CASE backend/src/finance/payments.service.spec.ts::FinanceAdjustments D4 joined journey BP-BLUEPRINT-0247-R02-AC-001 a declared finance parent, installed route` |
| US-18.1 Record cash and bank evidence under separate reference namespaces | PRODUCT-D4-BPA-FINANCE-ADJUSTMENTS | BP-FIN-MANUAL-SETTLEMENT-001 | BP-BLUEPRINT-0258-R01-AC-001 | `JEST-CASE backend/src/finance/payments.service.spec.ts::FinanceAdjustments D4 joined journey BP-BLUEPRINT-0258-R01-AC-001 record cash and bank evidence under separate reference namespaces` |
| US-18.1 Two concurrent submissions reuse the same bank reference and two corrections compete for remaining value: at most one | PRODUCT-D4-BPA-FINANCE-ADJUSTMENTS | BP-FIN-MANUAL-SETTLEMENT-001 | BP-BLUEPRINT-0259-R01-AC-001 | `JEST-CASE backend/src/finance/payments.service.spec.ts::FinanceAdjustments D4 joined journey BP-BLUEPRINT-0259-R01-AC-001 two concurrent submissions reuse the same bank reference` |
| US-18.1 An SMS, STK/USSD screen or browser redirect cannot mark settlement | PRODUCT-D4-BPA-FINANCE-ADJUSTMENTS | BP-FIN-MANUAL-SETTLEMENT-001 | BP-BLUEPRINT-0344-R01-AC-001 | `JEST-CASE backend/src/finance/payments.service.spec.ts::FinanceAdjustments D4 joined journey BP-BLUEPRINT-0344-R01-AC-001 an sms, stk/ussd screen or browser redirect cannot mark settlement` |
| US-18.1 Lose provider response for a contribution, then retry and send a manual receipt | PRODUCT-D4-BPA-FINANCE-ADJUSTMENTS | BP-FIN-MANUAL-SETTLEMENT-001 | BP-BLUEPRINT-0710-R03-AC-001 | `JEST-CASE backend/src/finance/payments.service.spec.ts::FinanceAdjustments D4 joined journey BP-BLUEPRINT-0710-R03-AC-001 lose provider response for a contribution, then retry` |
| US-18.3 Scope/filter/source version, row currency, completeness and estimates reconcile to the same authoritative cohort under | PRODUCT-D4-BPA-FINANCE-ADJUSTMENTS | BP-FIN-VIEW-001 | BP-FIN-VIEW-AC-001 | `JEST-CASE backend/src/finance/finance-analytics.service.spec.ts::FinanceAdjustments D4 joined journey BP-FIN-VIEW-AC-001 scope/filter/source version, row currency, completeness` |
| US-18.3 A payer with settled, pending, disputed and indeterminate amounts receives a complete currency-grouped as-of projection | PRODUCT-D4-BPA-FINANCE-ADJUSTMENTS | BP-FIN-VIEW-001 | BP-BLUEPRINT-0249-R02-AC-001 | `JEST-CASE backend/src/finance/finance-analytics.service.spec.ts::FinanceAdjustments D4 joined journey BP-BLUEPRINT-0249-R02-AC-001 a payer with settled, pending, disputed` |
| US-18.3 A filtered paginated view and export for the same as-of cohort agree exactly by currency | PRODUCT-D4-BPA-FINANCE-ADJUSTMENTS | BP-FIN-VIEW-001 | BP-BLUEPRINT-0274-R01-AC-001 | `JEST-CASE backend/src/finance/finance-analytics.service.spec.ts::FinanceAdjustments D4 joined journey BP-BLUEPRINT-0274-R01-AC-001 a filtered paginated view and export for the same as-of cohort agree` |
| US-18.3 A finance role or sponsor cannot read a sibling school payer history | PRODUCT-D4-BPA-FINANCE-ADJUSTMENTS | BP-FIN-VIEW-001 | BP-BLUEPRINT-0275-R01-AC-001 | `JEST-CASE backend/src/finance/finance-analytics.service.spec.ts::FinanceAdjustments D4 joined journey BP-BLUEPRINT-0275-R01-AC-001 a finance role or sponsor cannot read a sibling school payer history` |
| US-18.3 Issue an obligation from an approved fee version, record distinct authenticated/manual settlement | PRODUCT-D4-BPA-FINANCE-ADJUSTMENTS | BP-FIN-VIEW-001 | BP-BLUEPRINT-0476-FRESH012-AC-001 | `JEST-CASE backend/src/finance/finance-analytics.service.spec.ts::FinanceAdjustments D4 joined journey BP-BLUEPRINT-0476-FRESH012-AC-001 issue an obligation from an approved fee version` |
| US-18.4 A fee receipt cannot auto-post an external ledger or claim tax deductibility | PRODUCT-D4-BPA-FINANCE-ADJUSTMENTS | BP-FINANCE-ACCOUNTING-EXPORT-001 | BP-FINANCE-ACCOUNTING-EXPORT-AC-001 | `JEST-CASE backend/src/finance/finance-report-workbook.helper.spec.ts::FinanceAdjustments D4 joined journey BP-FINANCE-ACCOUNTING-EXPORT-AC-001 a fee receipt cannot auto-post an external ledger` |
| US-18.5 Absent threshold policy never auto-approves a refund | PRODUCT-D4-BPA-FINANCE-ADJUSTMENTS | BP-FINANCE-APPROVAL-POLICY-001 | BP-FINANCE-APPROVAL-POLICY-AC-001 | `JEST-CASE backend/src/finance/refunds-workflow.service.spec.ts::FinanceAdjustments D4 joined journey BP-FINANCE-APPROVAL-POLICY-AC-001 absent threshold policy never auto-approves a refund` |
| US-18.6 Non-response and late payment never create a risk score or deny health/education access | PRODUCT-D4-BPA-FINANCE-ADJUSTMENTS | BP-FINANCE-DEBT-ACTION-001 | BP-FINANCE-DEBT-ACTION-AC-001 | `JEST-CASE backend/src/finance/finance-fee-reminder-trigger.service.spec.ts::FinanceAdjustments D4 joined journey BP-FINANCE-DEBT-ACTION-AC-001 non-response and late payment never create a risk score` |
| US-18.6 A proposal or silence cannot create agreement | PRODUCT-D4-BPA-FINANCE-ADJUSTMENTS | BP-FINANCE-PAYMENT-PLAN-001 | BP-FINANCE-PAYMENT-PLAN-AC-001 | `JEST-CASE backend/src/finance/payment-plan-schedule-integrity.spec.ts::FinanceAdjustments D4 joined journey BP-FINANCE-PAYMENT-PLAN-AC-001 a proposal or silence cannot create agreement` |
| US-18.8 The acceptance matrix must detect duplicate cohorts, wrong scope, callback forgery, allocation/refund races | PRODUCT-D4-BPA-FINANCE-ADJUSTMENTS | BP-FINANCE-VERIFICATION-001 | BP-FINANCE-VERIFICATION-AC-001 | `JEST-CASE backend/src/finance/captured-cash-quarantine.helper.spec.ts::FinanceAdjustments D4 joined journey BP-FINANCE-VERIFICATION-AC-001 the acceptance matrix must detect duplicate cohorts, wrong scope` |
| US-18.7 Standing, timing, reviewer separation, evidence, notice and resulting correction are explicit and auditable | PRODUCT-D5-BPA-FINANCE-ADJUSTMENTS | BP-AID-APPEAL-001 | BP-AID-APPEAL-AC-001 | `JEST-CASE backend/src/common/graph-finance-adjustments-acceptance.spec.ts::FinanceAdjustments acceptance BP-AID-APPEAL-AC-001 standing, timing, reviewer separation, evidence, notice` |
| US-18.7 Submitting sensitive evidence neither grants an award nor renews it | PRODUCT-D5-BPA-FINANCE-ADJUSTMENTS | BP-AID-APPEAL-001 | BP-BLUEPRINT-0272-R03-AC-001 | `JEST-CASE backend/src/common/graph-finance-adjustments-acceptance.spec.ts::FinanceAdjustments acceptance BP-BLUEPRINT-0272-R03-AC-001 submitting sensitive evidence neither grants an award nor renews it` |
| US-18.7 Duplicate, late, inaccessible, sensitive-data, identity and response-loss cases create one application | PRODUCT-D5-BPA-FINANCE-ADJUSTMENTS | BP-AID-APPLICATION-001 | BP-AID-APPLICATION-AC-001 | `JEST-CASE backend/src/common/graph-finance-adjustments-acceptance.spec.ts::FinanceAdjustments acceptance BP-AID-APPLICATION-AC-001 duplicate, late, inaccessible, sensitive-data, identity` |
| US-18.7 Submitting sensitive evidence neither grants an award nor renews it | PRODUCT-D5-BPA-FINANCE-ADJUSTMENTS | BP-AID-APPLICATION-001 | BP-BLUEPRINT-0272-R01-AC-001 | `JEST-CASE backend/src/common/graph-finance-adjustments-acceptance.spec.ts::FinanceAdjustments acceptance BP-BLUEPRINT-0272-R01-AC-001 submitting sensitive evidence neither grants an award nor renews it` |
| US-18.7 Budget/concurrency, wrong obligation/currency, partial allocation, revocation | PRODUCT-D5-BPA-FINANCE-ADJUSTMENTS | BP-AID-CREDIT-001 | BP-AID-CREDIT-AC-001 | `JEST-CASE backend/src/common/graph-finance-adjustments-acceptance.spec.ts::FinanceAdjustments acceptance BP-AID-CREDIT-AC-001 budget/concurrency, wrong obligation/currency, partial allocation` |
| US-18.7 An award creates neither payment success nor a mutable invoice balance | PRODUCT-D5-BPA-FINANCE-ADJUSTMENTS | BP-AID-CREDIT-001 | BP-BLUEPRINT-0273-R01-AC-001 | `JEST-CASE backend/src/common/graph-finance-adjustments-acceptance.spec.ts::FinanceAdjustments acceptance BP-BLUEPRINT-0273-R01-AC-001 an award creates neither payment success nor a mutable invoice balance` |
| US-18.7 Opaque automation cannot decide | PRODUCT-D5-BPA-FINANCE-ADJUSTMENTS | BP-AID-DECISION-001 | BP-AID-DECISION-AC-001 | `JEST-CASE backend/src/common/graph-finance-adjustments-acceptance.spec.ts::FinanceAdjustments acceptance BP-AID-DECISION-AC-001 opaque automation cannot decide` |
| US-18.7 Submitting sensitive evidence neither grants an award nor renews it | PRODUCT-D5-BPA-FINANCE-ADJUSTMENTS | BP-AID-DECISION-001 | BP-BLUEPRINT-0272-R02-AC-001 | `JEST-CASE backend/src/common/graph-finance-adjustments-acceptance.spec.ts::FinanceAdjustments acceptance BP-BLUEPRINT-0272-R02-AC-001 submitting sensitive evidence neither grants an award nor renews it` |
| US-18.7 Eligibility inputs, authority, fairness, conflicts, notice/appeal, currency/accounting | PRODUCT-D5-BPA-FINANCE-ADJUSTMENTS | BP-AID-POLICY-001 | BP-AID-POLICY-AC-001 | `JEST-CASE backend/src/common/graph-finance-adjustments-acceptance.spec.ts::FinanceAdjustments acceptance BP-AID-POLICY-AC-001 eligibility inputs, authority, fairness, conflicts, notice/appeal` |
| US-18.7 A funding programme without current eligibility, prohibited-proxy, appeal, currency | PRODUCT-D5-BPA-FINANCE-ADJUSTMENTS | BP-AID-POLICY-001 | BP-BLUEPRINT-0271-R01-AC-001 | `JEST-CASE backend/src/common/graph-finance-adjustments-acceptance.spec.ts::FinanceAdjustments acceptance BP-BLUEPRINT-0271-R01-AC-001 a funding programme without current eligibility, prohibited-proxy` |
| US-18.2 Stale base, wrong source/currency, concurrent adjustment and response loss yield one balanced correction | PRODUCT-D5-BPA-FINANCE-ADJUSTMENTS | BP-FIN-CORRECTION-001 | BP-FIN-CORRECTION-AC-001 | `JEST-CASE backend/src/common/graph-finance-adjustments-acceptance.spec.ts::FinanceAdjustments acceptance BP-FIN-CORRECTION-AC-001 stale base, wrong source/currency, concurrent adjustment` |
| US-18.2 Withdraw a learner with active memberships and settled/published history: only active operational memberships close | PRODUCT-D5-BPA-FINANCE-ADJUSTMENTS | BP-FIN-CORRECTION-001 | BP-BLUEPRINT-0034-R02-AC-001 | `JEST-CASE backend/src/common/graph-finance-adjustments-acceptance.spec.ts::FinanceAdjustments acceptance BP-BLUEPRINT-0034-R02-AC-001 withdraw a learner with active memberships` |
| US-18.2 Change an invoice policy and process a refund: original invoice, settlement | PRODUCT-D5-BPA-FINANCE-ADJUSTMENTS | BP-FIN-CORRECTION-001 | BP-BLUEPRINT-0248-R01-AC-001 | `JEST-CASE backend/src/common/graph-finance-adjustments-acceptance.spec.ts::FinanceAdjustments acceptance BP-BLUEPRINT-0248-R01-AC-001 change an invoice policy and process a refund: original invoice` |
| US-18.2 Correct a fee after an invoice is issued and partly settled: issue a linked credit/superseding fact | PRODUCT-D5-BPA-FINANCE-ADJUSTMENTS | BP-FIN-CORRECTION-001 | BP-BLUEPRINT-0256-R02-AC-001 | `JEST-CASE backend/src/common/graph-finance-adjustments-acceptance.spec.ts::FinanceAdjustments acceptance BP-BLUEPRINT-0256-R02-AC-001 correct a fee after an invoice is issued` |
| US-18.2 Race refund, credit and reversal on one settled source: no transition exceeds remaining headroom | PRODUCT-D5-BPA-FINANCE-ADJUSTMENTS | BP-FIN-CORRECTION-001 | BP-BLUEPRINT-0269-R06-AC-001 | `JEST-CASE backend/src/common/graph-finance-adjustments-acceptance.spec.ts::FinanceAdjustments acceptance BP-BLUEPRINT-0269-R06-AC-001 race refund, credit and reversal on one settled source: no transition` |
| US-18.2 Correct a payment or published grade and request generic deletion | PRODUCT-D5-BPA-FINANCE-ADJUSTMENTS | BP-FIN-CORRECTION-001 | BP-BLUEPRINT-0489-R03-AC-001 | `JEST-CASE backend/src/common/graph-finance-adjustments-acceptance.spec.ts::FinanceAdjustments acceptance BP-BLUEPRINT-0489-R03-AC-001 correct a payment or published grade and request generic deletion` |
| US-18.4 Generation, disclosure, download/revocation and irreversible recipient behavior satisfy BP-EXPORT-001 | PRODUCT-D5-BPA-FINANCE-ADJUSTMENTS | BP-FIN-EXPORT-001 | BP-FIN-EXPORT-AC-001 | `JEST-CASE backend/src/common/graph-finance-adjustments-acceptance.spec.ts::FinanceAdjustments acceptance BP-FIN-EXPORT-AC-001 generation, disclosure, download/revocation` |
| US-18.4 A filtered paginated view and export for the same as-of cohort agree exactly by currency | PRODUCT-D5-BPA-FINANCE-ADJUSTMENTS | BP-FIN-EXPORT-001 | BP-BLUEPRINT-0274-R02-AC-001 | `JEST-CASE backend/src/common/graph-finance-adjustments-acceptance.spec.ts::FinanceAdjustments acceptance BP-BLUEPRINT-0274-R02-AC-001 a filtered paginated view and export for the same as-of cohort agree` |
| US-18.4 A finance role or sponsor cannot read a sibling school payer history | PRODUCT-D5-BPA-FINANCE-ADJUSTMENTS | BP-FIN-EXPORT-001 | BP-BLUEPRINT-0275-R02-AC-001 | `JEST-CASE backend/src/common/graph-finance-adjustments-acceptance.spec.ts::FinanceAdjustments acceptance BP-BLUEPRINT-0275-R02-AC-001 a finance role or sponsor cannot read a sibling school payer history` |
| US-18.1 Duplicate/replayed recording, reused receipt or bank references, wrong payer/learner/school/currency, stale invoice | PRODUCT-D5-BPA-FINANCE-ADJUSTMENTS | BP-FIN-MANUAL-SETTLEMENT-001 | BP-FIN-MANUAL-SETTLEMENT-AC-001 | `JEST-CASE backend/src/common/graph-finance-adjustments-acceptance.spec.ts::FinanceAdjustments acceptance BP-FIN-MANUAL-SETTLEMENT-AC-001 duplicate/replayed recording, reused receipt or bank references` |
| US-18.1 Creating an invoice must not mark settlement or imply refund approval | PRODUCT-D5-BPA-FINANCE-ADJUSTMENTS | BP-FIN-MANUAL-SETTLEMENT-001 | BP-BLUEPRINT-0057-R01-AC-001 | `JEST-CASE backend/src/common/graph-finance-adjustments-acceptance.spec.ts::FinanceAdjustments acceptance BP-BLUEPRINT-0057-R01-AC-001 creating an invoice must not mark settlement or imply refund approval` |
| US-18.1 A declared finance parent, installed route or provider SDK must not enable invoicing, manual settlement, penalties | PRODUCT-D5-BPA-FINANCE-ADJUSTMENTS | BP-FIN-MANUAL-SETTLEMENT-001 | BP-BLUEPRINT-0247-R02-AC-001 | `JEST-CASE backend/src/common/graph-finance-adjustments-acceptance.spec.ts::FinanceAdjustments acceptance BP-BLUEPRINT-0247-R02-AC-001 a declared finance parent, installed route` |
| US-18.1 Record cash and bank evidence under separate reference namespaces | PRODUCT-D5-BPA-FINANCE-ADJUSTMENTS | BP-FIN-MANUAL-SETTLEMENT-001 | BP-BLUEPRINT-0258-R01-AC-001 | `JEST-CASE backend/src/common/graph-finance-adjustments-acceptance.spec.ts::FinanceAdjustments acceptance BP-BLUEPRINT-0258-R01-AC-001 record cash and bank evidence under separate reference namespaces` |
| US-18.1 Two concurrent submissions reuse the same bank reference and two corrections compete for remaining value: at most one | PRODUCT-D5-BPA-FINANCE-ADJUSTMENTS | BP-FIN-MANUAL-SETTLEMENT-001 | BP-BLUEPRINT-0259-R01-AC-001 | `JEST-CASE backend/src/common/graph-finance-adjustments-acceptance.spec.ts::FinanceAdjustments acceptance BP-BLUEPRINT-0259-R01-AC-001 two concurrent submissions reuse the same bank reference` |
| US-18.1 An SMS, STK/USSD screen or browser redirect cannot mark settlement | PRODUCT-D5-BPA-FINANCE-ADJUSTMENTS | BP-FIN-MANUAL-SETTLEMENT-001 | BP-BLUEPRINT-0344-R01-AC-001 | `JEST-CASE backend/src/common/graph-finance-adjustments-acceptance.spec.ts::FinanceAdjustments acceptance BP-BLUEPRINT-0344-R01-AC-001 an sms, stk/ussd screen or browser redirect cannot mark settlement` |
| US-18.1 Lose provider response for a contribution, then retry and send a manual receipt | PRODUCT-D5-BPA-FINANCE-ADJUSTMENTS | BP-FIN-MANUAL-SETTLEMENT-001 | BP-BLUEPRINT-0710-R03-AC-001 | `JEST-CASE backend/src/common/graph-finance-adjustments-acceptance.spec.ts::FinanceAdjustments acceptance BP-BLUEPRINT-0710-R03-AC-001 lose provider response for a contribution, then retry` |
| US-18.3 Scope/filter/source version, row currency, completeness and estimates reconcile to the same authoritative cohort under | PRODUCT-D5-BPA-FINANCE-ADJUSTMENTS | BP-FIN-VIEW-001 | BP-FIN-VIEW-AC-001 | `JEST-CASE backend/src/common/graph-finance-adjustments-acceptance.spec.ts::FinanceAdjustments acceptance BP-FIN-VIEW-AC-001 scope/filter/source version, row currency, completeness` |
| US-18.3 A payer with settled, pending, disputed and indeterminate amounts receives a complete currency-grouped as-of projection | PRODUCT-D5-BPA-FINANCE-ADJUSTMENTS | BP-FIN-VIEW-001 | BP-BLUEPRINT-0249-R02-AC-001 | `JEST-CASE backend/src/common/graph-finance-adjustments-acceptance.spec.ts::FinanceAdjustments acceptance BP-BLUEPRINT-0249-R02-AC-001 a payer with settled, pending, disputed` |
| US-18.3 A filtered paginated view and export for the same as-of cohort agree exactly by currency | PRODUCT-D5-BPA-FINANCE-ADJUSTMENTS | BP-FIN-VIEW-001 | BP-BLUEPRINT-0274-R01-AC-001 | `JEST-CASE backend/src/common/graph-finance-adjustments-acceptance.spec.ts::FinanceAdjustments acceptance BP-BLUEPRINT-0274-R01-AC-001 a filtered paginated view and export for the same as-of cohort agree` |
| US-18.3 A finance role or sponsor cannot read a sibling school payer history | PRODUCT-D5-BPA-FINANCE-ADJUSTMENTS | BP-FIN-VIEW-001 | BP-BLUEPRINT-0275-R01-AC-001 | `JEST-CASE backend/src/common/graph-finance-adjustments-acceptance.spec.ts::FinanceAdjustments acceptance BP-BLUEPRINT-0275-R01-AC-001 a finance role or sponsor cannot read a sibling school payer history` |
| US-18.3 Issue an obligation from an approved fee version, record distinct authenticated/manual settlement | PRODUCT-D5-BPA-FINANCE-ADJUSTMENTS | BP-FIN-VIEW-001 | BP-BLUEPRINT-0476-FRESH012-AC-001 | `JEST-CASE backend/src/common/graph-finance-adjustments-acceptance.spec.ts::FinanceAdjustments acceptance BP-BLUEPRINT-0476-FRESH012-AC-001 issue an obligation from an approved fee version` |
| US-18.4 A fee receipt cannot auto-post an external ledger or claim tax deductibility | PRODUCT-D5-BPA-FINANCE-ADJUSTMENTS | BP-FINANCE-ACCOUNTING-EXPORT-001 | BP-FINANCE-ACCOUNTING-EXPORT-AC-001 | `JEST-CASE backend/src/common/graph-finance-adjustments-acceptance.spec.ts::FinanceAdjustments acceptance BP-FINANCE-ACCOUNTING-EXPORT-AC-001 a fee receipt cannot auto-post an external ledger` |
| US-18.5 Absent threshold policy never auto-approves a refund | PRODUCT-D5-BPA-FINANCE-ADJUSTMENTS | BP-FINANCE-APPROVAL-POLICY-001 | BP-FINANCE-APPROVAL-POLICY-AC-001 | `JEST-CASE backend/src/common/graph-finance-adjustments-acceptance.spec.ts::FinanceAdjustments acceptance BP-FINANCE-APPROVAL-POLICY-AC-001 absent threshold policy never auto-approves a refund` |
| US-18.6 Non-response and late payment never create a risk score or deny health/education access | PRODUCT-D5-BPA-FINANCE-ADJUSTMENTS | BP-FINANCE-DEBT-ACTION-001 | BP-FINANCE-DEBT-ACTION-AC-001 | `JEST-CASE backend/src/common/graph-finance-adjustments-acceptance.spec.ts::FinanceAdjustments acceptance BP-FINANCE-DEBT-ACTION-AC-001 non-response and late payment never create a risk score` |
| US-18.6 A proposal or silence cannot create agreement | PRODUCT-D5-BPA-FINANCE-ADJUSTMENTS | BP-FINANCE-PAYMENT-PLAN-001 | BP-FINANCE-PAYMENT-PLAN-AC-001 | `JEST-CASE backend/src/common/graph-finance-adjustments-acceptance.spec.ts::FinanceAdjustments acceptance BP-FINANCE-PAYMENT-PLAN-AC-001 a proposal or silence cannot create agreement` |
| US-18.8 The acceptance matrix must detect duplicate cohorts, wrong scope, callback forgery, allocation/refund races | PRODUCT-D5-BPA-FINANCE-ADJUSTMENTS | BP-FINANCE-VERIFICATION-001 | BP-FINANCE-VERIFICATION-AC-001 | `JEST-CASE backend/src/common/graph-finance-adjustments-acceptance.spec.ts::FinanceAdjustments acceptance BP-FINANCE-VERIFICATION-AC-001 the acceptance matrix must detect duplicate cohorts, wrong scope` |

---

## Agent implementation request

Copy when asking an agent to implement this feature (`@` this file):

```text
Implement feature 18 (BPA-FINANCE-ADJUSTMENTS) from @features/feature-18-finance-adjustments.md on branch `feature/18-finance-adjustments`.
Work strictly layer by layer, one graph task at a time, and only after the previous task's evidence is retained:
  D1 PRODUCT-D1-BPA-FINANCE-ADJUSTMENTS: keep the requirement trace (SPEC-CASE requirement-trace) true; do not edit requirements to fit code.
  D2 PRODUCT-D2-BPA-FINANCE-ADJUSTMENTS: add the nonactivating policy helper and its spec at backend/src/common/graph-finance-adjustments-policy-helper.spec.ts; it enables no operation and carries no secret, provider or tenant value.
  D3 PRODUCT-D3-BPA-FINANCE-ADJUSTMENTS: implement the server-side trust/data primitives behind NestJS DTOs with explicit tenant plus school/resource predicates; regenerate OpenAPI and the TypeScript and Dart client projections through the pinned scripts only.
  D4 PRODUCT-D4-BPA-FINANCE-ADJUSTMENTS: compose the D3 primitives into the portal journeys named under Screen Requirements (MUI, same-origin /api BFF); no direct Supabase business-data calls.
  D5 PRODUCT-D5-BPA-FINANCE-ADJUSTMENTS: write the acceptance, adverse-case and mutation proofs at backend/src/common/graph-finance-adjustments-acceptance.spec.ts and retain environment evidence; infer no deployment or production success.
Map every Gherkin scenario to its Test Coverage Map anchor and make each anchor a real, passing case in its canonical check (backend: node scripts/canonical-backend-verification.mjs run, then check, with the Docker daemon verified first).
Respect the god-file caps (service <= 200 lines, controller <= 150) by extracting -helper.ts files; never hand-edit generated files; every schema change is a migration with RLS and tenant_id.
Do not implement behavior not in this spec. Where this spec says OPEN, stop and record the owner decision instead of choosing a value.
```

### Declared implementation files

These exact paths are this feature's `implementation_paths` in `features/anchors/BPA-FINANCE-ADJUSTMENTS.json`. The catalogue rebind adds them, with the test files under `new_paths`, to the named task's write paths (graph write scopes are exact files, so a file not listed here or in `new_paths` cannot be written). New logic goes in the named helper files so services stay within 200 lines, controllers 150 and portal files 300. If the implementation needs a file that is not listed, stop and request a catalogue rebind; do not write outside the declared paths.

- `PRODUCT-D3-BPA-FINANCE-ADJUSTMENTS`: `backend/src/finance/finance-adjustments.controller.ts`, `backend/src/finance/finance-adjustments.helper.ts`, `backend/src/finance/dto/finance-adjustments.dto.ts`

---

## Definition of Done

- [ ] every anchor implemented and passing in its canonical check
- [ ] migrations applied and reversible; OpenAPI + generated clients regenerated
- [ ] isolation / authorization negative tests pass
- [ ] UX states + accessibility verified; docs and living reference updated
- [ ] graph product completion recorded; release-profile status updated
- [ ] all 29 functional requirements (FR-001..FR-029) and Success Criteria SC-001..SC-005 satisfied
- [ ] Test Coverage Map complete: 180 anchors across the five graph tasks in `features/anchors/BPA-FINANCE-ADJUSTMENTS.json`, none renamed or weakened to pass
- [ ] manual settlement, correction and report/view rows (list A) are proven end to end with exact decimal arithmetic and a multi-currency refusal, each with a real red/green mutation
- [ ] no settled payment, issued invoice or correction row can be edited or deleted in place (static check plus database-level enforcement)
- [ ] filtered paginated view and export agree exactly by currency for cohorts larger than one page, including pending, disputed and indeterminate amounts
- [ ] rows outside list A (export, aid, payment plan, debt action, approval policy, accounting export) are absent from navigation, OpenAPI discovery and the SDK under FIRST_SCHOOL_PORTAL_V1 with a denial proof, and no payment provider operation is reachable
- [ ] FR-028 route-inventory test passes: no legacy finance handler writes money outside the ledger contract (mutation proof: re-enable `PATCH /finance/payments/:id` amount edits, watch it fail)
- [ ] FR-029 refund proof: every refusal fails closed (headroom across refunds and reversals, same-actor decision, currency mismatch, non-conclusive or provider-settled source, missing destination or cash custody evidence, delete or `process`-as-approval), the five delegated legacy refund routes record the same ledger fact, idempotency contract, capability decision and audit row as the replacement operation, and `DELETE /finance/refunds/:id` plus `POST /payments/stripe/refund` answer the disabled response (mutation proof: drop the distinct-actor check and watch the same-actor refusal pass wrongly)
- [ ] minor-unit exponent table and quarantine-on-inexact backfill verified; provisional rate limits applied with shared fail-closed counters

---

## Out of Scope

- Fee items, fee-policy versions, obligations, credits, waivers, allocation of value, provider payment initiation, callbacks, reconciliation, provider refunds, reversals and disputes ([Feature 19 — Finance collection](feature-19-finance-collection.md)). Manual ledger refunds are IN scope through FR-029; a provider-settled refund is refundable only by the provider refund operation owned by Feature 19.
- SaaS subscription billing, plans, add-ons and platform invoices (subscription features, `backend/src/billing`).
- Payment providers of any kind (M-Pesa, MTN MoMo, Airtel Money, Stripe); none is enabled or claimed.
- General-ledger, tax or donor output and any accounting-provider posting (separate candidate; only the refusal rule is here).
- Library fines and replacement obligations ([Feature 23 — Library](feature-23-library.md)); they use this ledger but are specified there.
- Procurement, payroll and staff compensation (payroll is a separate unapproved family; see [Feature 17](feature-17-employment-relationships.md)).
- Native-app payment and offline payment flows (no admitted profile).

---

## Release Status

Profile positions come from `PRODUCT_REQUIREMENT_REGISTER.csv` and `FIRST_SCHOOL_PORTAL_V1.md` (itself a DRAFT, unapproved proposal). Nothing in this table enables an operation; enabling needs the ADR-007 envelope and the owner's trust decisions.

| Requirement | Register profile | Record kind | FIRST_SCHOOL_PORTAL_V1 position |
|---|---|---|---|
| `BP-AID-APPEAL-001` | PILOT_TEMPLATE_UNAPPROVED | ATOMIC_REQUIREMENT | List C: disabled in this profile |
| `BP-AID-APPLICATION-001` | PILOT_TEMPLATE_UNAPPROVED | ATOMIC_REQUIREMENT | List C: disabled in this profile |
| `BP-AID-CREDIT-001` | PILOT_TEMPLATE_UNAPPROVED | ATOMIC_REQUIREMENT | List C: disabled in this profile |
| `BP-AID-DECISION-001` | PILOT_TEMPLATE_UNAPPROVED | ATOMIC_REQUIREMENT | List C: disabled in this profile |
| `BP-AID-POLICY-001` | PILOT_TEMPLATE_UNAPPROVED | ATOMIC_REQUIREMENT | List C: disabled in this profile |
| `BP-FIN-CORRECTION-001` | PILOT_TEMPLATE_UNAPPROVED | ATOMIC_REQUIREMENT | List A: proposed ENABLED |
| `BP-FIN-EXPORT-001` | PILOT_TEMPLATE_UNAPPROVED | ATOMIC_REQUIREMENT | List B: owner-decision candidate (OWNER-EXPORT-001); disabled unless the packet enables it |
| `BP-FIN-MANUAL-SETTLEMENT-001` | PILOT_TEMPLATE_UNAPPROVED | ATOMIC_REQUIREMENT | List A: proposed ENABLED |
| `BP-FIN-VIEW-001` | PILOT_TEMPLATE_UNAPPROVED | ATOMIC_REQUIREMENT | List A: proposed ENABLED |
| `BP-PAYMENT-REFUND-001` | PILOT_TEMPLATE_UNAPPROVED | ATOMIC_REQUIREMENT | List A by the owner decision of 2026-11-25 (register row 100): the ledger refund operation `finance.refund.request` / `finance.refund.approve` (FR-029). `BP_GLOBAL_AC_005` stays PENDING and the profile file still lists the row in list B, so nothing is admitted until both acts land |
| `BP-FINANCE-ACCOUNTING-EXPORT-001` | FULL_SCOPE_PROPOSAL_UNAPPROVED | CONTROL_PREREQUISITE | Not listed: disabled (no reachable success path, BP-RELEASE-AC-001) |
| `BP-FINANCE-APPROVAL-POLICY-001` | FULL_SCOPE_PROPOSAL_UNAPPROVED | CONTROL_PREREQUISITE | Not listed: disabled (no reachable success path, BP-RELEASE-AC-001) |
| `BP-FINANCE-DEBT-ACTION-001` | FULL_SCOPE_PROPOSAL_UNAPPROVED | CONTROL_PREREQUISITE | Not listed: disabled (no reachable success path, BP-RELEASE-AC-001) |
| `BP-FINANCE-PAYMENT-PLAN-001` | FULL_SCOPE_PROPOSAL_UNAPPROVED | ATOMIC_REQUIREMENT | Not listed: disabled (no reachable success path, BP-RELEASE-AC-001) |
| `BP-FINANCE-VERIFICATION-001` | FULL_SCOPE_PROPOSAL_UNAPPROVED | CONTROL_PREREQUISITE | Not listed: disabled (no reachable success path, BP-RELEASE-AC-001) |

**FIRST_SCHOOL_PORTAL_V1:** `BP-FIN-MANUAL-SETTLEMENT-001` (row 38), `BP-FIN-CORRECTION-001` (row 40) and `BP-FIN-VIEW-001` (row 42) are list A: proposed ENABLED, depending on LB-07 (school policy values) and OWNER-FINANCE-001. `BP-PAYMENT-REFUND-001` (row 100) is proposed list A by the owner decision of 2026-11-25 through the ledger refund operation `finance.refund.request` / `finance.refund.approve` (FR-029); its profile row, its register `BP_GLOBAL_AC_005` cell and the OWNER-FINANCE-001 refund clause are all still unrevised, so no refund operation is admitted today. `BP-FIN-EXPORT-001` is list B (disabled unless OWNER-EXPORT-001 enables it). `BP-AID-POLICY-001`, `-APPLICATION-001`, `-DECISION-001`, `-CREDIT-001` and `-APPEAL-001` are list C: disabled. `BP-FINANCE-ACCOUNTING-EXPORT-001`, `-APPROVAL-POLICY-001`, `-DEBT-ACTION-001`, `-PAYMENT-PLAN-001` and `-VERIFICATION-001` are unlisted control or full-scope rows and are disabled; the verification control is nonetheless the method by which the enabled rows are proven.

**Waiting on owner decisions:** OWNER-FINANCE-001 and the school's fee schedule (2026-11-13), PROFILE-R1 (2026-11-06), OWNER-EXPORT-001, OWNER-GRANT-001 (preparer and approver roles), LB-08 (retention and tax stance), the reviewed profile revision that moves `BP-PAYMENT-REFUND-001` out of list B, and the LB-06-K14 disposition of its `BP_GLOBAL_AC_005` cell.

**Post-launch rows:** export, approval policy, payment plan, debt action, accounting export, then aid (policy, application, decision, credit, appeal). Refunds are no longer a post-launch row: the owner decision of 2026-11-25 puts the ledger refund operation in the first school (FR-029).

**Activation blockers from the register (generated).** 15 of the 15 owned rows carry at least one `PENDING` global cell (table under Requirements); each such row stays unapprovable and unactivatable until its cells are dispositioned (BP-GLOBAL-AC-013). `FIRST_SCHOOL_PORTAL_V1` is a DRAFT, unapproved profile with activation state `NOT_LISTED`, so a list-A row is only "proposed ENABLED (draft, unapproved)" until PROFILE-R1 approval and the ADR-007 signed envelope admit it; nothing in this file is ENABLED today.

---

## Masterpiece Conformance

Guiding question: if this spec is followed strictly, does it produce the PRODUCTION-COMPLETE outcome defined in `docs/architecture/MASTERPIECE_WORKFLOW.md`? Answer: only for the rows a release profile enables, and only after the evidence below exists; this file is a Draft control hypothesis, not an approval (every governing decision carries `implementation_approval: false`).

### 1. Specification integrity

Evidence that this file is the correct, current, complete-enough expression of the outcome: it traces 15 PRODUCT_SPEC requirements and 41 acceptance criteria (each cited by id in Functional Requirements, Gherkin and, for FR-001..FR-028, the Test Coverage Map) to 23 accepted Blueprint candidates and 24 normative Blueprint spans (Blueprint Reconciliation), to the release-profile position of every row (Release Status) and to the owner decisions named under Related. Facts cite their source; assumptions are labelled under Assumptions; every material unknown is an OPEN item with a decision id or an owner and due date (Dependencies, Risks & Open Questions), and none is resolved by invention.

Evidence that would prove this specification wrong (falsifiers; any one returns the work to the earliest affected phase and repairs the clause before code or tests are made green against it):

1. The school's real cash practice cannot meet a distinct approver for every correction (a one-person bursary): separation of duties cannot be waived (LB-07-FINANCE), so the finance journey would not ship rather than the requirement relaxing.
2. A real fee schedule uses installments, discounts or cheques at receipt: those rows (disabled in the profile) would have to be enabled by a reviewed profile revision with their own cells.
3. Counsel or the school requires tax or VAT on fees: BrightPath computes none, so a tax requirement would be a new candidate with its own jurisdiction contract.
4. The live data shows settled payments already edited in place or deleted: the backfill needs a reconstruction step and an incident review before the ledger can be trusted.
5. A paper receipt book is the school's actual source of truth and arrives after the fact: the captured-date and evidence provenance fields would need a backdating rule that still forbids silent overwrite.

### 2. Implementation conformance

Chain per requirement: requirement -> acceptance criteria -> decision -> implementation boundary -> independent evidence -> production signal -> recovery control. Detection is the anchor set plus the production signals; containment is the release-profile gate (no row is reachable unless a profile names it), the per-feature flag and the server-side kill switch; reversal is the expand/contract rollback or forward-recovery path in Rollout, Migration & Feature Flags.

| Requirement | ACs | Decision | Implementation boundary (graph tasks) | Independent evidence (D5 acceptance anchors) | Production signal | Recovery control |
|---|---|---|---|---|---|---|
| `BP-AID-APPEAL-001` | 2 | `DECISION::BP-AID-APPEAL-001` | PRODUCT-D2..D5-BPA-FINANCE-ADJUSTMENTS | `backend/src/common/graph-finance-adjustments-acceptance.spec.ts` | appeals by state (aggregate) | idempotent retry, append-only correction, flag/kill switch (Failure Modes & Recovery) |
| `BP-AID-APPLICATION-001` | 2 | `DECISION::BP-AID-APPLICATION-001` | PRODUCT-D2..D5-BPA-FINANCE-ADJUSTMENTS | `backend/src/common/graph-finance-adjustments-acceptance.spec.ts` | applications by state (aggregate) | idempotent retry, append-only correction, flag/kill switch (Failure Modes & Recovery) |
| `BP-AID-CREDIT-001` | 2 | `DECISION::BP-AID-CREDIT-001` | PRODUCT-D2..D5-BPA-FINANCE-ADJUSTMENTS | `backend/src/common/graph-finance-adjustments-acceptance.spec.ts` | aid credit headroom remaining | idempotent retry, append-only correction, flag/kill switch (Failure Modes & Recovery) |
| `BP-AID-DECISION-001` | 2 | `DECISION::BP-AID-DECISION-001` | PRODUCT-D2..D5-BPA-FINANCE-ADJUSTMENTS | `backend/src/common/graph-finance-adjustments-acceptance.spec.ts` | decisions by human reviewer (aggregate) | idempotent retry, append-only correction, flag/kill switch (Failure Modes & Recovery) |
| `BP-AID-POLICY-001` | 2 | `DECISION::BP-AID-POLICY-001` | PRODUCT-D2..D5-BPA-FINANCE-ADJUSTMENTS | `backend/src/common/graph-finance-adjustments-acceptance.spec.ts` | aid policy versions in force | idempotent retry, append-only correction, flag/kill switch (Failure Modes & Recovery) |
| `BP-FIN-CORRECTION-001` | 6 | `DECISION::BP-FIN-CORRECTION-001` | PRODUCT-D2..D5-BPA-FINANCE-ADJUSTMENTS | `backend/src/common/graph-finance-adjustments-acceptance.spec.ts` | `finance.correction.approved\|refused`; settled-row edit alarm (must be zero) | idempotent retry, append-only correction, flag/kill switch (Failure Modes & Recovery) |
| `BP-FIN-EXPORT-001` | 3 | `DECISION::BP-FIN-EXPORT-001` | PRODUCT-D2..D5-BPA-FINANCE-ADJUSTMENTS | `backend/src/common/graph-finance-adjustments-acceptance.spec.ts` | `finance.export.generated\|revoked` | idempotent retry, append-only correction, flag/kill switch (Failure Modes & Recovery) |
| `BP-FIN-MANUAL-SETTLEMENT-001` | 7 | `DECISION::BP-FIN-MANUAL-SETTLEMENT-001` | PRODUCT-D2..D5-BPA-FINANCE-ADJUSTMENTS | `backend/src/common/graph-finance-adjustments-acceptance.spec.ts` | `finance.settlement.recorded\|refused` by reason class; settlement-to-allocation age | idempotent retry, append-only correction, flag/kill switch (Failure Modes & Recovery) |
| `BP-FIN-VIEW-001` | 5 | `DECISION::BP-FIN-VIEW-001` | PRODUCT-D2..D5-BPA-FINANCE-ADJUSTMENTS | `backend/src/common/graph-finance-adjustments-acceptance.spec.ts` | report/export reconciliation failures (must be zero) | idempotent retry, append-only correction, flag/kill switch (Failure Modes & Recovery) |
| `BP-FINANCE-ACCOUNTING-EXPORT-001` | 1 | `DECISION::BP-FINANCE-ACCOUNTING-EXPORT-001` | PRODUCT-D2..D5-BPA-FINANCE-ADJUSTMENTS | `backend/src/common/graph-finance-adjustments-acceptance.spec.ts` | accounting export refusals | idempotent retry, append-only correction, flag/kill switch (Failure Modes & Recovery) |
| `BP-FINANCE-APPROVAL-POLICY-001` | 1 | `DECISION::BP-FINANCE-APPROVAL-POLICY-001` | PRODUCT-D2..D5-BPA-FINANCE-ADJUSTMENTS | `backend/src/common/graph-finance-adjustments-acceptance.spec.ts` | refund approvals without a policy version (must be zero) | idempotent retry, append-only correction, flag/kill switch (Failure Modes & Recovery) |
| `BP-FINANCE-DEBT-ACTION-001` | 1 | `DECISION::BP-FINANCE-DEBT-ACTION-001` | PRODUCT-D2..D5-BPA-FINANCE-ADJUSTMENTS | `backend/src/common/graph-finance-adjustments-acceptance.spec.ts` | education-access denials caused by payment state (must be zero) | idempotent retry, append-only correction, flag/kill switch (Failure Modes & Recovery) |
| `BP-FINANCE-PAYMENT-PLAN-001` | 1 | `DECISION::BP-FINANCE-PAYMENT-PLAN-001` | PRODUCT-D2..D5-BPA-FINANCE-ADJUSTMENTS | `backend/src/common/graph-finance-adjustments-acceptance.spec.ts` | plans in review state by age | idempotent retry, append-only correction, flag/kill switch (Failure Modes & Recovery) |
| `BP-FINANCE-VERIFICATION-001` | 1 | `DECISION::BP-FINANCE-VERIFICATION-001` | PRODUCT-D2..D5-BPA-FINANCE-ADJUSTMENTS | `backend/src/common/graph-finance-adjustments-acceptance.spec.ts` | mutation-proof receipt age per controlling check | idempotent retry, append-only correction, flag/kill switch (Failure Modes & Recovery) |
| `BP-PAYMENT-REFUND-001` | 5 | `DECISION::BP-PAYMENT-REFUND-001` | PRODUCT-D3..D5-BPA-FINANCE-ADJUSTMENTS (ledger refund operation, additive destination migration and legacy refund delegation) | `backend/src/common/graph-finance-adjustments-acceptance.spec.ts` and, until the catalogue rebind, `backend/src/finance-collection/ledger/refund-reversal-dispute-race.us-19.9.spec.ts` | `finance.refund.requested\|applied\|rejected` by reason class; settlement-headroom breaches (must be zero) | idempotent retry by `intent_id`, reject instead of delete, flag/kill switch (Failure Modes & Recovery) |

A check counts as evidence only if it exercises the authoritative NestJS boundary, can fail (mutation proof, BP-GLOBAL-AC-012), and is bound to the exact tree and environment claimed; a green unit test, a contained release guard or a dormant route is not conformance evidence for the code behind it.

### 3. Completion path

- **IMPLEMENTED**: code written for D2 to D4; verification may still be open.
- **VERIFIED**: every anchor in the Test Coverage Map is green on the exact tree through the canonical backend battery.
- **CODE-CONVERGED**: the frozen zero anchor and the INV-VERIFY-053 stopping condition (MASTERPIECE_WORKFLOW.md) at the unchanged commit H; this proves repository convergence only.
- **RELEASE-READY**: exact artifact, migration, configuration, recovery, security and operational evidence ready for promotion under a named profile.
- **PRODUCTION-COMPLETE**: deployed, the critical journeys below and their SLO signals healthy through the observation window, follow-ups owned.
- **FIXED-NOT-LIVE**: repository work verified but a declared owner action (profile approval, counsel matrix, provider decision, deployment) remains; it is never called deployed or closed, and each such item has a named owner in Open Questions.

Critical journeys that define completion for this feature:

- A finance preparer records a cash or bank settlement; the receipt is generated from the committed record and the obligation is allocated.
- A finance approver appends a correction to a part-settled invoice; the old invoice and payment remain reconstructable.
- A principal views a complete, currency-grouped as-of finance report that reconciles to its export.
- A duplicate or replayed settlement submission produces exactly one settlement.

Observation window, SLO thresholds and the on-call owner are profile evidence and stay OPEN until the owner sets them (OWNER-OPS-001); no number is claimed here.

Reachability: rows 38, 40, 42 and 100 are list A and are the only rows of this feature that can become RELEASE-READY and PRODUCTION-COMPLETE for the first school, and only after PROFILE-R1, the school's signed fee policy (2026-11-13) and the finance evidence matrix pass. The other eleven requirements are disabled or unlisted and can reach at most VERIFIED/CODE-CONVERGED as dark target code. The live finance modules are admitted code containing provider, refund, payment-edit and stored-balance behaviours that are in audit scope and are not conformance evidence even where a release guard contains them. FIXED-NOT-LIVE items and owners: fee schedule, methods and roles (school via owner, 2026-11-13), cash custody and receipt policy (school via owner), retention and tax stance (counsel, LB-08), owner receipts for OWNER-FINANCE-001 (owner, PROFILE-R1).

**Observation window (cross-spec convention).** For `FIRST_SCHOOL_PORTAL_V1` the controlled-release observation window is 28 days from S3 (the first qualifying teaching day under LB-06-F13, planning 2027-01-11) to S3+28, with paper dual-running and the solo on-call of OWNER-OPS-001-ONCALL; for a row that profile does not enable, PRODUCTION-COMPLETE means the server denial proof stays healthy through that window. A later profile names its own window in its approved profile (planning default 28 days). Platform RPO/RTO follow the OWNER-OPS-001-TARGETS evidence gate (README cross-spec conventions).

## Re-recording an unconfirmed staff payment (INV-VERIFY-191, PROVISIONAL)

The Record Payment dialog sends one `receipt_number` for one logical payment, because the server derives the
settlement intent from it. A re-record after a lost or 5xx answer sends the same number. PROVISIONAL, awaiting the
owner: while such a payment is unresolved the dialog refuses to send it under another payment method, since another
method is another ledger namespace and would not replay.

When the server answers `replayed: true`, the send stored nothing new: an earlier send under that number had already
stored the payment. The dialog MUST NOT report it as recorded. It says the earlier payment was already recorded and
nothing new was added, closes with a cleared form, and takes a new operation id and payment day, so a separate
payment recorded afterwards is stored as its own fact. An unanswered or 5xx retry keeps the id. PROVISIONAL, awaiting
the owner: a replayed answer generates no receipt and sends no email or SMS, because the dialog cannot tell a retry
from a separate payment.
