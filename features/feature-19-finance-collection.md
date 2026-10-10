# Feature: Finance Collection: Fee Policy, Obligations, Allocation and Provider Settlement

**Feature ID:** 19
**BrightPath feature:** BPA-FINANCE-COLLECTION
**Branch pattern:** `feature/19-finance-collection`
**Status:** Draft
**Created:** 2026-10-09
**Input:** Define fee policy as drafted then immutably published versions, issue learner and payer obligations idempotently from a frozen version, allocate settled value exactly, and only where a named provider operation is separately admitted accept authenticated provider evidence, so that initiation, acceptance, redirect, timeout or receipt never counts as settlement and no overdue state silently denies education.
**Graph tasks:** PRODUCT-D1-BPA-FINANCE-COLLECTION (spec) · PRODUCT-D2..D5-BPA-FINANCE-COLLECTION (implementation)
**Depends on:** Graph `requires` (generated from `docs/product/PRODUCT_DEVELOPMENT_TASKS.json`; a named D3 must be proved first): [feature-09](feature-09-communication-moderation.md) `PRODUCT-D3-BPA-COMMUNICATION-MODERATION` (before this feature's D4/D5); [feature-18](feature-18-finance-adjustments.md) `PRODUCT-D3-BPA-FINANCE-ADJUSTMENTS` (before this feature's D4/D5); [feature-21](feature-21-identity-relationships.md) `PRODUCT-D3-BPA-IDENTITY-RELATIONSHIPS` (before this feature's D4/D5); [feature-31](feature-31-record-boundaries.md) `PRODUCT-D3-BPA-RECORD-BOUNDARIES` (before this feature's D4/D5); [feature-37](feature-37-tenant-isolation.md) `PRODUCT-D3-BPA-TENANT-ISOLATION` (before this feature's D4/D5); [feature-39](feature-39-typed-offline.md) `PRODUCT-D3-BPA-TYPED-OFFLINE` (before this feature's D4/D5); [feature-73](feature-73-provider-custody.md) `PRODUCT-D3-BPB-PROVIDER-CUSTODY` (before this feature's D4/D5); always GRAPH-SETUP, BLUEPRINT-SEMANTICS and this feature's own D1 to D2 to D3 chain. Co-delivered cluster (mutual D3 prerequisites, delivered together): 01, 02, 05, 14, 15, 18, 21, 30, 31, 36, 37, 39, 42, 52, 73. Functional context (informative, not graph edges): [Feature 21 — Identity relationships](feature-21-identity-relationships.md) (payer and guardian relationships, delegation), [Feature 22 — Learner membership](feature-22-learner-membership.md) (frozen enrolment cohorts), [Feature 24 — Locale and jurisdiction policy](feature-24-locale-policy.md) (levels, calendar-linked applicability); platform prerequisites BP-FIN-FEES-001, BP-FIN-PROVIDER-SETTLEMENT-001, BP-FIN-ADJUSTMENT-001 (controlled-draft parents), BP-INT-PROVIDER-001 (provider custody), BP-RELEASE-ACTIVATION-001 and ADR-007. [Feature 18 — Finance adjustments](feature-18-finance-adjustments.md) builds on the ledger specified here.
**Related:** PRODUCT_SPEC requirements BP-FEE-ITEM-001, BP-FEE-POLICY-DRAFT-001, BP-FEE-POLICY-PUBLISH-001, BP-FINANCE-DUE-POLICY-001, BP-INVOICE-CREDIT-001, BP-INVOICE-ISSUE-001, BP-INVOICE-WAIVER-001, BP-PAYMENT-ACCESSIBLE-UX-001, BP-PAYMENT-ALLOCATE-001, BP-PAYMENT-CALLBACK-001, BP-PAYMENT-DISPUTE-001, BP-PAYMENT-INITIATE-001, BP-PAYMENT-RECONCILE-001, BP-PAYMENT-REFUND-001, BP-PAYMENT-REVERSAL-001, BP-PAYMENT-SETTLE-001 (35 candidates incl. BP-CAND-0057, 0058, 0202, 0250 to 0268, 0319, 0320, 0344, 0411, 0412, 0449, 0450, 0476, 0477, 0710); BLUEPRINT.md 2.7, chapter 9 (9.1 to 9.5, 9.9), 12.5, 17.6; owner decisions LB-07-FINANCE (OWNER-FINANCE-001), OWNER-PROVIDER-001, OWNER-API-001, OWNER-EXPORT-001; FIRST_SCHOOL_PORTAL_V1 rows 36, 37, 39 and the list B/C finance rows; ADR-005, ADR-006, ADR-007.

---

## User Stories

### US-19.1: Define fee items and drafts under an exact scope
**As a** finance preparer  
**I want to** create or supersede a fee item and a scoped, versioned fee-policy draft with exact currency, applicability and due rule  
**So that** ambiguous cohort, currency, due rule, discount precedence, overlapping applicability and in-use changes can never publish or mutate issued obligations, and nothing applies to all students by default

**Priority:** P1  
**Independent test:** Create two sibling-school policies with different currencies: neither charges a learner outside its frozen school and cohort; a draft with ambiguous precedence cannot publish or issue.  
**Owned requirements:** BP-FEE-ITEM-001, BP-FEE-POLICY-DRAFT-001  
**Acceptance scenarios:** see US-19.1 under Acceptance Criteria

### US-19.2: Publish one immutable fee-policy version independently of invoicing
**As a** finance approver  
**I want to** publish a fee-policy version as a distinct, authorized transition  
**So that** concurrent publication freezes one exact version, unpaid invoices and older versions are unchanged, and draft-edit authority alone cannot publish

**Priority:** P1  
**Independent test:** Publish the same draft concurrently from two sessions: one version is frozen. A preparer holding only draft-edit authority is refused.  
**Owned requirements:** BP-FEE-POLICY-PUBLISH-001  
**Acceptance scenarios:** see US-19.2 under Acceptance Criteria

### US-19.3: Issue a learner and payer obligation cohort exactly once
**As a** finance preparer  
**I want to** issue obligations for a frozen cohort from an approved fee version in one idempotent operation  
**So that** concurrency, replay, changed membership or rules, partial batches and lost responses yield one exact obligation per item with no orphan amount, and missing currency, duplicate payer linkage or stale enrolment are visible per-item refusals

**Priority:** P1  
**Independent test:** Kill the worker after one invoice commits but before acknowledgement, then resume: one invoice per cohort item and the unfinished items are listed. A draft fee cannot issue an invoice.  
**Owned requirements:** BP-INVOICE-ISSUE-001  
**Acceptance scenarios:** see US-19.3 under Acceptance Criteria

### US-19.4: Allocate settled value exactly and visibly
**As a** finance preparer  
**I want to** allocate one conclusively captured or manual settlement across eligible obligations  
**So that** concurrent or partial allocation, wrong learner, payer or currency, and excess amounts conserve total captured and unallocated value, and without an approved policy settled value stays visibly unallocated

**Priority:** P1  
**Independent test:** Allocate concurrently from two sessions against one settlement: totals are conserved and the loser is refused. With no allocation policy, nothing allocates automatically.  
**Owned requirements:** BP-PAYMENT-ALLOCATE-001  
**Acceptance scenarios:** see US-19.4 under Acceptance Criteria

### US-19.5: Apply credits and waivers without impersonating payment
**As a** finance approver  
**I want to** apply an exact credit or waiver to eligible obligations under its own policy and headroom  
**So that** excess, cross-currency or cross-payer credits are refused, a waiver never looks like cash or provider settlement, and racing waivers and credits conserve outstanding value and preserve the original obligation

**Priority:** P3  
**Independent test:** Race a waiver and a credit on one obligation: outstanding value is conserved and the original obligation is preserved. A waiver cannot reuse refund authority.  
**Owned requirements:** BP-INVOICE-CREDIT-001, BP-INVOICE-WAIVER-001  
**Acceptance scenarios:** see US-19.5 under Acceptance Criteria

### US-19.6: Initiate a provider payment exactly zero-or-once
**As a** payer or finance preparer (only where a named provider operation is admitted)  
**I want to** reserve and initiate one payment intent against one named provider operation and account  
**So that** a retry, timeout or lost response reproduces the same server-issued effect, never a second charge, never a settled label, and no raw card data or provider secret is held by any client or store

**Priority:** P3  
**Independent test:** Drop the initiation response after the provider accepts: the operation stays indeterminate with its reservation and no second charge until authoritative reconciliation.  
**Owned requirements:** BP-PAYMENT-INITIATE-001  
**Acceptance scenarios:** see US-19.6 under Acceptance Criteria

### US-19.7: Accept authenticated provider callbacks as evidence and recognize settlement
**As a** platform (provider callback handler)  
**I want to** accept a cryptographically authenticated callback as provider evidence and recognize a settlement fact only from conclusive account-bound evidence  
**So that** forged, replayed, late, reordered or wrong-account callbacks and callback-before-initiation never misattribute or duplicate value, and initiation, acceptance, redirect and timeout never create a settled fact

**Priority:** P3  
**Independent test:** Alter raw callback bytes while keeping the signature: rejected with no state change. Deliver a valid callback before the initiation response: the original reserved intent settles once.  
**Owned requirements:** BP-PAYMENT-CALLBACK-001, BP-PAYMENT-SETTLE-001  
**Acceptance scenarios:** see US-19.7 under Acceptance Criteria

### US-19.8: Reconcile indeterminate provider operations without a new charge
**As a** finance preparer with narrow reconciliation authority  
**I want to** reconcile one indeterminate provider operation to a conclusive or still-indeterminate state  
**So that** stable provider identity, retries, timeouts, revocation and conflicting evidence never create a new charge or release the reservation before proof of outcome, even after the actor's profile is revoked

**Priority:** P3  
**Independent test:** Revoke the actor after initiation: new charges are blocked while a narrowly privileged reconciliation still resolves the intent.  
**Owned requirements:** BP-PAYMENT-RECONCILE-001  
**Acceptance scenarios:** see US-19.8 under Acceptance Criteria

### US-19.9: Refund, reverse and dispute without rewriting settlement truth
**As a** finance approver  
**I want to** request, approve and reconcile a refund, record a reversal as a new ledger transition, and open and resolve a dispute  
**So that** excess or concurrent refunds, stale approvals, provider ambiguity and lost responses retain one refundable headroom, provider success is never labelled early, and a dispute never silently alters settlement

**Priority:** P3  
**Independent test:** Race refund, credit and reversal on one settled source: none exceeds remaining headroom and a provider refund timeout stays indeterminate.  
**Owned requirements:** BP-PAYMENT-REFUND-001, BP-PAYMENT-REVERSAL-001, BP-PAYMENT-DISPUTE-001  
**Acceptance scenarios:** see US-19.9 under Acceptance Criteria

### US-19.10: Overdue policy and payment UX never deny education or score hardship
**As a** payer on a shared, low-literacy device and school administrator  
**I want to** see exact fees and currency with safe alternatives, and have overdue handling follow approved grace, notice, fairness and appeal rules  
**So that** crossing a school-local due date creates no label, reminder, penalty, meal restriction, document block or progression denial without an approved policy, and a timeout says reconciliation is pending

**Priority:** P2  
**Independent test:** Cross a due date across the school timezone boundary with no due-policy: no overdue label or restriction appears. A timeout shows "reconciliation pending" and prior payment timing never restricts a learner.  
**Owned requirements:** BP-FINANCE-DUE-POLICY-001, BP-PAYMENT-ACCESSIBLE-UX-001  
**Acceptance scenarios:** see US-19.10 under Acceptance Criteria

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
- **FR-009** (BP-GLOBAL-AC-006): Money MUST be exact decimal or integer minor units with one explicit ISO 4217 currency per value, never combined across currencies without an approved conversion contract; no currency, country, provider or language is a compiled-in default (the live code's `DEFAULT_CURRENCY` constant is a gap, not a rule). Dates use the school's authoritative timezone and calendar. Decimal columns serialise to JSON strings; check the column type on the correct model before any money fix.
- **FR-010** (BP-CAND-0476): Fee policy, obligation, settlement, allocation, adjustment and dispute are separate exact-money states; initiation alone cannot settle, correction cannot erase history, balance and receipt cannot represent settlement until the distinct authenticated or manual ledger transition occurs, and reports reconcile by currency and complete cohort (BLUEPRINT.md 2.7, 9.1).
- **FR-011** (BP-CAND-0261): Every provider operation MUST be enabled separately for a named country, currency, product, version and proven live merchant account, with recorded credential custody, request authentication, idempotency and correlation, callback signature and canonical bytes, tenant and account routing, amount semantics, sandbox/live separation, status and reconciliation API, disable control, alert and runbook; the client can choose neither callback identity, settlement state nor trusted amount (BLUEPRINT.md 9.4, 12.5).
- **FR-012** (BP-CAND-0450): No BrightPath web or native client, log, queue, telemetry stream or store may capture or retain raw card data or provider credentials; an independently approved provider handoff uses only its exact minimum transient capability, and a capability approved for inbound collection does not admit payout, recurring mandate or refund (each needs its own operation admission).
- **FR-013** (BP-GLOBAL-AC-005): An offline draft cannot initiate a charge or display settled or failed provider status; a lost initiation response after reconnect remains indeterminate and never invites another charge. This feature is online-only in every admitted profile.
- **FR-014** (BP-FEE-ITEM-001): the system MUST ensure that create/supersede one fee item with exact currency, applicability and due rule. Acceptance obligations: [BP-FEE-ITEM-AC-001] stale version, wrong school/cohort/currency, overlapping applicability and in-use change preserve prior interpretation and cannot mutate issued obligations. [BP-BLUEPRINT-0250-R01-AC-001] Create two sibling-school policies with differing currency and discount eligibility: draft creation cannot charge a learner outside the frozen school/cohort rules or silently apply a staff-child discount. [BP-BLUEPRINT-0251-R01-AC-001] A draft fee cannot issue an invoice; concurrent publish attempts freeze one exact policy version and issuance references that version without republishing it.
- **FR-015** (BP-FEE-POLICY-DRAFT-001): the system MUST ensure that create or supersede one scoped versioned fee-policy draft separately from individual fee items. Acceptance obligations: [BP-FEE-POLICY-DRAFT-AC-001] A draft with ambiguous cohort, currency, due rule or discount precedence cannot publish or issue obligations; editing the draft preserves prior published fee interpretation.
- **FR-016** (BP-FEE-POLICY-PUBLISH-001): the system MUST ensure that publish one authorized immutable fee-policy version independently of invoicing. Acceptance obligations: [BP-FEE-POLICY-PUBLISH-AC-001] Concurrent publication freezes one exact version; unpaid invoices and old policy versions are unchanged, and a caller holding draft-edit authority alone cannot publish.
- **FR-017** (BP-FINANCE-DUE-POLICY-001): Control prerequisite (never an operation by itself): the system MUST ensure that overdue policy cannot silently deny education or safeguarding. Acceptance obligations: [BP-FINANCE-DUE-POLICY-AC-001] Across a school timezone boundary, disputed or indeterminate value cannot trigger an unapproved penalty, meal restriction, document block or progression denial; approved reminders follow grace and appeal rules. With the due-policy absent or missing its grace, notice, fairness, partial-value, dispute or appeal decision, crossing a school-local due date creates no overdue label, reminder, penalty or restriction. A disputed, partial or indeterminate settlement cannot automatically deny admission, progression, transfer, graduation, documents, meals, health or safeguarding access; the case remains visible for authorized review.
- **FR-018** (BP-INVOICE-CREDIT-001): the system MUST ensure that apply one authorized exact credit to eligible obligations. Acceptance obligations: [BP-INVOICE-CREDIT-AC-001] excess/cross-currency/cross-payer credit, concurrent allocation, reversal and replay preserve one remaining headroom and provenance. [BP-BLUEPRINT-0256-R01-AC-001] Correct a fee after an invoice is issued and partly settled: issue a linked credit/superseding fact without modifying the old invoice or payment record. [BP-BLUEPRINT-0269-R04-AC-001] Race refund, credit and reversal on one settled source: no transition exceeds remaining headroom; provider refund timeout stays indeterminate and original receipts remain attributable.
- **FR-019** (BP-INVOICE-ISSUE-001): the system MUST ensure that issue one idempotent learner/payer obligation cohort from an approved fee version. Acceptance obligations: [BP-INVOICE-ISSUE-AC-001] concurrency, replay, changed membership/rule, partial batch and lost response yield one exact obligation per operation with no orphan/unallocated amount. [BP-BLUEPRINT-0202-R01-AC-001] A client redirect/prompt or ambiguous payment cannot mark fee settled or auto-reject application; any nonpayment effect must preserve approved waiver/hardship/notice/appeal paths. [BP-BLUEPRINT-0251-R02-AC-001] A draft fee cannot issue an invoice; concurrent publish attempts freeze one exact policy version and issuance references that version without republishing it. [BP-BLUEPRINT-0252-R01-AC-001] Change enrollment after cohort capture: existing batch preserves its cohort and version while a new batch sees the change; retry cannot silently recapture a different cohort. [BP-BLUEPRINT-0253-R01-AC-001] Missing currency, duplicate payer linkage and stale enrollment each produce a visible per-item refusal; no zero amount, first relationship or all-students default is substituted. [BP-BLUEPRINT-0254-R01-AC-001] Kill the worker after one invoice commits but before acknowledgement; resumption yields one invoice and receipt per cohort item and exposes remaining unfinished items. [BP-BLUEPRINT-0255-R01-AC-001] A document names its exact committed invoice version; failed delivery neither invalidates the invoice nor marks it received or paid. [BP-BLUEPRINT-0476-R01-AC-001] Create an invoice and provider initiation without settled funds; balance and receipt cannot represent settlement until the distinct authenticated ledger transition occurs.
- **FR-020** (BP-INVOICE-WAIVER-001): the system MUST ensure that apply one authorized exact waiver under its own policy, reason and remaining obligation headroom. Acceptance obligations: [BP-INVOICE-WAIVER-AC-001] A waiver cannot impersonate cash/provider settlement or reuse credit/refund authority; racing waivers and credits conserve exact outstanding value and preserve the original obligation.
- **FR-021** (BP-PAYMENT-ACCESSIBLE-UX-001): Control prerequisite (never an operation by itself): the system MUST ensure that payment UX supports privacy, literacy and uncertain outcomes without scoring hardship. Acceptance obligations: [BP-PAYMENT-ACCESSIBLE-UX-AC-001] A shared-device low-literacy payer sees exact fees/currency and safe alternatives; a timeout says reconciliation pending and prior payment timing cannot restrict a learner.
- **FR-022** (BP-PAYMENT-ALLOCATE-001): the system MUST ensure that allocate one conclusively captured/manual settlement across eligible obligations. Acceptance obligations: [BP-PAYMENT-ALLOCATE-AC-001] concurrent/partial allocation, wrong learner/payer/currency, excess amount and correction conserve total captured and unallocated headroom. [BP-BLUEPRINT-0058-R04-AC-001] Race refund/allocation with a late authenticated callback: conserve captured amount by account/currency and keep ambiguous outcomes reserved until reconciliation. [BP-BLUEPRINT-0259-R02-AC-001] Two concurrent submissions reuse the same bank reference and two corrections compete for remaining value: at most one valid effect occurs and the printed receipt cannot establish settlement. [BP-BLUEPRINT-0261-R02-AC-001] Concurrent initiation against the same obligation cannot reserve more headroom than available; revoked payer or school authority is refused before provider contact. Two concurrent payment initiations competing for the last approved provider-operation quota reserve at most the available quota before any provider call. Missing, expired or exhausted quota authority refuses a new initiation while preserving reconciliation of already-possible effects. [BP-BLUEPRINT-0265-R01-AC-001] Concurrent allocations racing on settlement and obligation both conserve exact value; accepted or indeterminate funds allocate nothing and duplicate replay returns the prior allocation. [BP-BLUEPRINT-0268-R01-AC-001] Without an approved allocation policy, settled value stays visibly unallocated; with one, competing obligations follow documented priority and currency compatibility rather than an implicit oldest-first rule. [BP-BLUEPRINT-0476-R03-AC-001] Create an invoice and provider initiation without settled funds; balance and receipt cannot represent settlement until the distinct authenticated ledger transition occurs.
- **FR-023** (BP-PAYMENT-CALLBACK-001): the system MUST ensure that accept one cryptographically authenticated provider callback as provider evidence. Acceptance obligations: [BP-PAYMENT-CALLBACK-AC-001] wrong merchant/environment/tenant, forged/replayed/late/out-of-order callback, reused provider ID and callback-before-initiation cannot misattribute or duplicate value. [BP-BLUEPRINT-0058-R02-AC-001] Race refund/allocation with a late authenticated callback: conserve captured amount by account/currency and keep ambiguous outcomes reserved until reconciliation. [BP-BLUEPRINT-0141-R01-AC-001] Mark a webhook public and submit forged/replayed wrong-merchant callback: provider authentication, tenant correlation and idempotency still deny it. [BP-BLUEPRINT-0264-R01-AC-001] Exercise callback-before-response, duplicate, reordered, late-success and conflicting-status callbacks; forged canonical bytes or tenant/account mismatch never alter money. [BP-BLUEPRINT-0344-R02-AC-001] An SMS, STK/USSD screen or browser redirect cannot mark settlement; ambiguous bank matching remains a proposal unless exact authoritative account/intent/reference binding is proved. [BP-BLUEPRINT-0411-AC-001] Change raw callback bytes, account routing, timestamp or nonce while retaining the signature; reject without changing the correlated financial state. [BP-BLUEPRINT-0412-R01-AC-001] Crash after callback receipt but before durable reconciliation/acknowledgement; provider retry resolves the same recorded event without a duplicate effect. [BP-BLUEPRINT-0449-R02-AC-001] Deliver an authentic successful callback before initiation response and again after timeout/revocation; settle the original reserved intent once and keep account/currency binding.
- **FR-024** (BP-PAYMENT-DISPUTE-001): the system MUST ensure that open/resolve one payment dispute without silently altering settlement truth. Acceptance obligations: [BP-PAYMENT-DISPUTE-AC-001] standing, evidence access, deadlines, provider states, provisional treatment, notice/appeal and resolution remain versioned and exact. [BP-BLUEPRINT-0269-R03-AC-001] Race refund, credit and reversal on one settled source: no transition exceeds remaining headroom; provider refund timeout stays indeterminate and original receipts remain attributable. [BP-BLUEPRINT-0476-R05-AC-001] Create an invoice and provider initiation without settled funds; balance and receipt cannot represent settlement until the distinct authenticated ledger transition occurs.
- **FR-025** (BP-PAYMENT-INITIATE-001): the system MUST ensure that reserve/initiate one payment intent against one named provider `catalogue_operation_id`/account with declared `ZERO_OR_ONE` charge-effect cardinality. Acceptance obligations: [BP-PAYMENT-INITIATE-AC-001] one `intent_id` and its `idempotency_key` binding, exact amount/currency, actor/payer/tenant/resource scope and semantic digest, provider account, stale obligation, distinct retry `request_id` values, timeout and lost response reproduce the same zero-or-one server-issued `effect_id` and cannot create another charge or label settlement. [BP-BLUEPRINT-0058-R01-AC-001] Race refund/allocation with a late authenticated callback: conserve captured amount by account/currency and keep ambiguous outcomes reserved until reconciliation. [BP-BLUEPRINT-0261-R01-AC-001] Concurrent initiation against the same obligation cannot reserve more headroom than available; revoked payer or school authority is refused before provider contact. Two concurrent payment initiations competing for the last approved provider-operation quota reserve at most the available quota before any provider call. Missing, expired or exhausted quota authority refuses a new initiation while preserving reconciliation of already-possible effects. [BP-BLUEPRINT-0262-R01-AC-001] Changing client amount, callback identity, merchant or currency cannot alter the authorized request; the request retains BrightPath intent and exact account binding. [BP-BLUEPRINT-0263-R01-AC-001] Drop the initiation response after the provider accepts it: the operation remains indeterminate with reservation retained and no second charge until authoritative reconciliation. [BP-BLUEPRINT-0273-R02-AC-001] An award creates neither payment success nor a mutable invoice balance; a credit is a distinct exact ledger fact and a sponsor cannot read family or academic details by funding it. [BP-BLUEPRINT-0319-R01-AC-001] An offline draft cannot initiate a charge or display settled/failed provider status; lost initiation response after reconnect remains indeterminate and never invites another charge. [BP-BLUEPRINT-0449-R01-AC-001] Deliver an authentic successful callback before initiation response and again after timeout/revocation; settle the original reserved intent once and keep account/currency binding. [BP-BLUEPRINT-0476-R02-AC-001] Create an invoice and provider initiation without settled funds; balance and receipt cannot represent settlement until the distinct authenticated ledger transition occurs. [BP-BLUEPRINT-0710-R01-AC-001] Lose provider response for a contribution, then retry and send a manual receipt; the original authentic settlement identity remains authoritative with no duplicate charge. [BP-BLUEPRINT-0450-FRESH010-AC-001] Seed raw card-data and provider-credential canaries across every BrightPath web/native client, log, queue, telemetry stream and store. None captures or retains those values. An independently approved provider handoff uses only its exact minimum transient capability; that capability is never raw card data or a provider secret, and no client/store exception is implied.
- **FR-026** (BP-PAYMENT-RECONCILE-001): the system MUST ensure that reconcile one indeterminate provider operation to a conclusive or still-indeterminate state. Acceptance obligations: [BP-PAYMENT-RECONCILE-AC-001] stable provider identity, retry/timeout, revocation and conflicting evidence never create a new charge or release reservation before outcome proof. [BP-BLUEPRINT-0058-R03-AC-001] Race refund/allocation with a late authenticated callback: conserve captured amount by account/currency and keep ambiguous outcomes reserved until reconciliation. [BP-BLUEPRINT-0202-R02-AC-001] A client redirect/prompt or ambiguous payment cannot mark fee settled or auto-reject application; any nonpayment effect must preserve approved waiver/hardship/notice/appeal paths. [BP-BLUEPRINT-0263-R02-AC-001] Drop the initiation response after the provider accepts it: the operation remains indeterminate with reservation retained and no second charge until authoritative reconciliation. [BP-BLUEPRINT-0264-R02-AC-001] Exercise callback-before-response, duplicate, reordered, late-success and conflicting-status callbacks; forged canonical bytes or tenant/account mismatch never alter money. [BP-BLUEPRINT-0266-R02-AC-001] Revoke profile, subscription and role after initiation; new payments are denied while a minimally scoped service can reconcile, contain or correct the existing effect. [BP-BLUEPRINT-0319-R02-AC-001] An offline draft cannot initiate a charge or display settled/failed provider status; lost initiation response after reconnect remains indeterminate and never invites another charge. [BP-BLUEPRINT-0320-R02-AC-001] Connection loss, malformed proxy response and process death after possible effect all retain the same indeterminate operation; only authenticated status can resolve it. [BP-BLUEPRINT-0344-R03-AC-001] An SMS, STK/USSD screen or browser redirect cannot mark settlement; ambiguous bank matching remains a proposal unless exact authoritative account/intent/reference binding is proved. [BP-BLUEPRINT-0412-R02-AC-001] Crash after callback receipt but before durable reconciliation/acknowledgement; provider retry resolves the same recorded event without a duplicate effect. [BP-BLUEPRINT-0449-R03-AC-001] Deliver an authentic successful callback before initiation response and again after timeout/revocation; settle the original reserved intent once and keep account/currency binding. [BP-BLUEPRINT-0477-AC-001] Revoke the actor/profile after initiating a possibly completed payment; block new charges while a narrowly privileged reconciliation resolves that intent. [BP-BLUEPRINT-0710-R02-AC-001] Lose provider response for a contribution, then retry and send a manual receipt; the original authentic settlement identity remains authoritative with no duplicate charge.
- **FR-027** (BP-PAYMENT-REFUND-001): the system MUST ensure that request/approve/reconcile one exact refund under configured separation of duties. Acceptance obligations: [BP-PAYMENT-REFUND-AC-001] excess/concurrent refund, stale approval, provider ambiguity, late outcome and lost response retain one refundable headroom and never label provider success early. [BP-BLUEPRINT-0058-R05-AC-001] Race refund/allocation with a late authenticated callback: conserve captured amount by account/currency and keep ambiguous outcomes reserved until reconciliation. [BP-BLUEPRINT-0269-R01-AC-001] Race refund, credit and reversal on one settled source: no transition exceeds remaining headroom; provider refund timeout stays indeterminate and original receipts remain attributable. [BP-BLUEPRINT-0450-AC-001] Approve inbound collection only and attempt payout, recurring mandate or refund; deny each capability lacking its own operation admission. [BP-BLUEPRINT-0476-R04-AC-001] Create an invoice and provider initiation without settled funds; balance and receipt cannot represent settlement until the distinct authenticated ledger transition occurs.
- **FR-028** (BP-PAYMENT-REVERSAL-001): the system MUST ensure that record/reconcile one provider or manual reversal as a new ledger transition. Acceptance obligations: [BP-PAYMENT-REVERSAL-AC-001] source settlement, authority, exact amount/currency, concurrent adjustment and allocation effects preserve ledger conservation/history. [BP-BLUEPRINT-0269-R02-AC-001] Race refund, credit and reversal on one settled source: no transition exceeds remaining headroom; provider refund timeout stays indeterminate and original receipts remain attributable.
- **FR-029** (BP-PAYMENT-SETTLE-001): the system MUST ensure that recognize one exact provider settlement fact from authenticated account-bound conclusive evidence. Acceptance obligations: [BP-PAYMENT-SETTLE-AC-001] Initiation, acceptance, redirect and timeout cannot create a settled fact; duplicate, contradictory or wrong-account evidence preserves one source-linked settlement or a visible indeterminate dispute.
- **FR-030** (all 16 rows; `BP-GLOBAL-AC-013`): The register's `PENDING` cells for this feature are named here because each one blocks activation of its row (profile section 10 item 1) and no row may be reported `RELEASE-READY` while one remains:
  - `BP-FEE-ITEM-001`, `BP-INVOICE-ISSUE-001`, `BP-PAYMENT-ALLOCATE-001` (list A), `BP-INVOICE-CREDIT-001`, `BP-PAYMENT-REFUND-001`, `BP-PAYMENT-REVERSAL-001` (list B), `BP-PAYMENT-INITIATE-001` and `BP-PAYMENT-DISPUTE-001` (list C): `BP_GLOBAL_AC_005` `PENDING`; every other cell `APPLIES`.
  - `BP-PAYMENT-CALLBACK-001` and `BP-PAYMENT-RECONCILE-001` (list C): `BP_GLOBAL_AC_005`, `008` and `009` `PENDING`; every other cell `APPLIES`.
  - `BP-FEE-POLICY-DRAFT-001`, `BP-FEE-POLICY-PUBLISH-001`, `BP-INVOICE-WAIVER-001`, `BP-PAYMENT-SETTLE-001`, `BP-FINANCE-DUE-POLICY-001` and `BP-PAYMENT-ACCESSIBLE-UX-001` (unlisted): `BP_GLOBAL_AC_001` to `012` `PENDING`, `013` `APPLIES`.
  Recommended disposition for the LB-06 review (OPEN, not decided here): for the three list A rows, `BP_GLOBAL_AC_005` is `APPLIES`, satisfied for an online-only profile by FR-006 and FR-013 (explicit offline state, nothing saved locally, committed versus indeterminate distinguished, lost response reconciled under the same `intent_id`), with the LB-18 decision cited as evidence; it is not `N/A`, because the indeterminate and committed states still apply online. Until the review records each cell, the implementation MUST satisfy every `PENDING` cell as if it applied.

### Global acceptance applicability (BP-GLOBAL-AC-013, generated from the register)

Every owned row carries the per-row cells of `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv` columns `BP_GLOBAL_AC_001..013`. Under BP-GLOBAL-AC-013 and PRODUCT_SPEC section 6 an `APPLIES` cell is discharged by this spec's FRs, Gherkin scenarios and Definition of Done (security/isolation in Data Ownership & Isolation and Security, Privacy & Offline; accessibility in UX Content; offline in Security, Privacy & Offline; operations in Observability & Operations; release in Release Status), and a `PENDING` cell is an open owner/reviewer disposition that blocks approval and activation of the row; it is never read as satisfied.

| Rows | Record kind / profile | `APPLIES` | `PENDING` |
|------|-----------------------|-----------|-----------|
| `BP-FEE-ITEM-001`, `BP-INVOICE-CREDIT-001`, `BP-INVOICE-ISSUE-001`, `BP-PAYMENT-ALLOCATE-001`, `BP-PAYMENT-DISPUTE-001`, `BP-PAYMENT-INITIATE-001`, `BP-PAYMENT-REFUND-001`, `BP-PAYMENT-REVERSAL-001` | ATOMIC_REQUIREMENT / PILOT_TEMPLATE_UNAPPROVED | 001..004, 006..013 | 005 |
| `BP-FEE-POLICY-DRAFT-001`, `BP-FEE-POLICY-PUBLISH-001`, `BP-INVOICE-WAIVER-001`, `BP-PAYMENT-SETTLE-001` | ATOMIC_REQUIREMENT / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |
| `BP-FINANCE-DUE-POLICY-001`, `BP-PAYMENT-ACCESSIBLE-UX-001` | CONTROL_PREREQUISITE / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |
| `BP-PAYMENT-CALLBACK-001`, `BP-PAYMENT-RECONCILE-001` | ATOMIC_REQUIREMENT / PILOT_TEMPLATE_UNAPPROVED | 001..004, 006..007, 010..013 | 005, 008..009 |

---

## Assumptions

- FIRST_SCHOOL_PORTAL_V1 (a DRAFT, unapproved profile) proposes `BP-FEE-ITEM-001` (row 36), `BP-INVOICE-ISSUE-001` (row 37) and `BP-PAYMENT-ALLOCATE-001` (row 39) as proposed ENABLED (draft, unapproved); `BP-INVOICE-CREDIT-001`, `BP-PAYMENT-REFUND-001` and `BP-PAYMENT-REVERSAL-001` are list B (credit and refund disabled; reversal enabled only if the school accepts bank transfers); `BP-PAYMENT-INITIATE-001`, `-CALLBACK-001`, `-RECONCILE-001` and `-DISPUTE-001` are list C (disabled); the six other rows (fee-policy draft and publish, waiver, settle, due-policy and accessible-UX controls) are unlisted and disabled. Payments in V1 are manual cash and bank recording only (profile section 8): no provider is enabled or claimed.
- OWNER-FINANCE-001 (LB-07-FINANCE, decided by the delegated session, not owner-approved) fixes: manual cash/bank only; one currency with exact minor units; the preparer of a fee-policy draft is not the approver who publishes it; allocation is an explicit act unless the school's written policy states a rule; obligations bind to the learner and the payer is text on the settlement; the school's paper receipt number is the receipt reference; BrightPath computes no tax; discounts, refunds, credits and waivers stay disabled. The fee schedule, methods and roles are due from the school by 2026-11-13.
- The live `finance`, `financial` and `billing` modules include M-Pesa, MTN, Airtel, Stripe and bank-transfer code and a platform `DEFAULT_CURRENCY` of "KES". That code is current-state evidence only; a release guard that contains it is not conformance evidence for it. `billing` is SaaS subscription billing, owned by the subscription features and out of scope.
- A provider operation is a separately admitted candidate for a named country, currency, product and version; Safaricom, MTN, Airtel and others named in discovery documents are candidates, not availability claims (CLAUDE.md rule 7).
- Fee amounts are as the school states them; rounding comes from the school's written policy; BrightPath invents no scale, weight, rounding rule or discount.
- Native-app payment flows are out of the first profile; any phone-first payment surface needs wireframes before Flutter work.

## Edge Cases

- A draft fee is submitted for invoicing: refused; only a published version can issue.
- Two sessions publish the same draft: exactly one version is frozen; the other receives the frozen version identity.
- A fee applies to "all students" by omission: refused; applicability must be explicit (school, cohort, period, item, currency).
- A staff-child or sibling discount appears without an approved eligibility policy: not applied.
- Enrolment changes after the cohort was captured: the existing batch keeps its cohort and version; a new batch sees the change; a retry never silently recaptures a different cohort.
- A learner has two payer linkages or none, or the currency is missing: a visible per-item refusal; no zero amount, first relationship or all-students default is substituted.
- The worker is killed after one invoice commits and before acknowledgement: resumption yields one invoice and one receipt per item and lists unfinished items.
- Invoice delivery fails: the invoice remains valid but is not marked received or paid.
- A settlement is allocated concurrently from two sessions, or racing a refund: value is conserved; the loser is refused; accepted or indeterminate funds allocate nothing.
- No allocation policy exists: settled value stays unallocated and visible; "oldest first" is never assumed.
- A callback arrives before the initiation response, twice, out of order, late, or with conflicting status: one state machine yields one settled effect or a visible indeterminate state.
- Raw callback bytes, account routing, timestamp or nonce change while the signature is kept: rejected with no state change.
- The provider response is lost after acceptance: the operation is indeterminate; the reservation is retained; no second charge until authoritative status.
- Profile, subscription or role is revoked after initiation: new payments are denied; a narrowly privileged service can still reconcile, contain or correct the existing effect.
- A refund is requested for more than remaining headroom, or races a credit or reversal: refused; a provider refund timeout stays indeterminate.
- The due date is crossed at a school-local midnight boundary with a disputed or indeterminate amount: no overdue label, reminder, penalty, meal restriction, document block or progression denial.
- A client redirect, SMS or STK/USSD prompt claims success: it is never settlement; ambiguous bank matching stays a proposal.

## Success Criteria

- **SC-001**: All 16 requirements and 69 acceptance criteria have a Gherkin scenario, 345 Test Coverage Map rows and an anchor that fails when its guarantee is removed (BP-GLOBAL-AC-012).
- **SC-002**: A cohort issuance interrupted at random items and resumed yields exactly one invoice per item, zero duplicates and a complete list of unfinished items, across a stress loop with injected failures.
- **SC-003**: No code path creates a settled fact from an initiation, acceptance, redirect, timeout, SMS or client assertion; only an authenticated, account-bound conclusive source or a manual recording does (negative tests and a static check).
- **SC-004**: Parallel allocations, refunds, credits, waivers and reversals on one source never exceed remaining headroom or conserved value, in every tested interleaving.
- **SC-005**: No fee, invoice, overdue label, reminder, penalty or restriction exists in the first-school profile beyond the list A rows; no provider operation is reachable.

---

## Data Ownership & Isolation

Authority is never inferred from a role label, rank or wildcard (`docs/architecture/RBAC.md`). The authoritative boundary is NestJS authorization plus explicit tenant and school/resource predicates; client navigation and guards are presentation only. Backend Prisma runs as `service_role` and bypasses RLS, so RLS independently protects non-bypassing roles but can never repair an unscoped backend query. The ADR-006 topology applies: one group root, one school per leaf, with sibling leaves isolated from each other.

| Rule | Requirement |
|---|---|
| Tenant and school scope | Fee items, policy versions, obligations, settlements, allocations, credits and provider intents carry `tenant_id` and a required leaf `organization_id` (the live `fee_structures`, `invoices` and `payments` have it nullable); every query predicates both; a cross-school learner, payer or invoice is refused. |
| Applicability | A fee applies only to the exact tenant, leaf, period, cohort and item named by the published version; nothing applies to all students by default. |
| Payer authority | A payer sees and settles only delegated obligations (Feature 21); revoked payer or school authority is refused before any provider contact. |
| Capabilities | Distinct capabilities: `finance.fee.draft`, `finance.fee.publish`, `finance.invoice.issue`, `finance.settlement.allocate`, `finance.credit.apply`, `finance.waiver.apply`, `finance.provider.initiate`, `finance.provider.reconcile`, `finance.refund.request`, `finance.refund.approve`, `finance.reversal.record`, `finance.dispute.manage`. Draft-edit authority alone cannot publish; the preparer is not the approver. |
| Provider scope | A callback is bound to exactly one tenant, merchant account, environment and operation; the client chooses none of these; wrong merchant, environment or tenant is rejected. |
| Reconciliation after revocation | A minimum privileged reconciliation, containment, correction and audit path stays executable for an already-initiated effect after profile, subscription or role revocation, but cannot start a new effect. |
| Audit | Every publication, issuance item, allocation, credit, waiver, provider intent, callback, reconciliation and refund writes an atomic audit fact bound to its intent id, `effect_id` and ledger identity. |

---

## Key Entities

- **FeeItem / FeePolicyDraft**: scoped, versioned draft with exact currency, applicability, due rule, optionality and discount precedence.
- **FeePolicyVersion**: published, immutable, authorized-frozen version referenced by issuance.
- **ObligationCohort / Obligation**: idempotent cohort operation and the learner and payer obligations with exact lines; a rendered invoice is a content-addressed projection of the committed version.
- **Settlement**: manual or provider-recognized settled value with provenance (Feature 18 specifies manual recording).
- **Allocation**: explicit assignment of settled value to obligations; unallocated value is first-class and visible.
- **Credit / Waiver**: distinct exact ledger transitions with their own policy, reason and headroom.
- **PaymentIntent / ProviderOperation**: reservation and initiation against a named provider `catalogue_operation_id` and account with declared `ZERO_OR_ONE` charge-effect cardinality, plus the server-issued `effect_id`.
- **ProviderEvidence**: authenticated callback or status event, replay-safe and uniquely bound; not settlement until recognized.
- **Reconciliation**: resolution of an indeterminate operation to conclusive or still-indeterminate.
- **Refund / Reversal / Dispute**: distinct adjustment transitions under separation of duties and exact headroom.
- **DuePolicy**: approved grace, notice, fairness, partial-value, dispute and appeal rules; absent means no overdue consequence.

---

## API Requirements

NestJS is the only business API (CLAUDE.md rule 3); no client calls Supabase business data and no browser redirect, STK/USSD prompt or webhook is the sole settlement authority. Only the list A rows are proposed for the first school; provider operations are absent. Lists use cursor pagination (limit 1..100) with declared completeness; every mutation carries an `intent_id`; money is an exact decimal string with a currency code.

| Operation | Method and path (proposed) | Purpose | Authorization predicate | Idempotency |
|---|---|---|---|---|
| Create / supersede fee item and draft | `POST /finance/fee-items`, `POST /finance/fee-policy-drafts`, `PATCH .../:id` | Scoped drafts; edits create new draft versions | `finance.fee.draft` for the leaf; version compare-and-set | `ZERO_OR_ONE` |
| Publish fee-policy version | `POST /finance/fee-policy-drafts/:id/publish` | Freeze one version | `finance.fee.publish` (distinct from draft authority and actor) | `ZERO_OR_ONE`; concurrent publish returns the frozen version |
| Issue obligation cohort | `POST /finance/obligation-batches`, `GET /finance/obligation-batches/:id` | Frozen cohort + version; per-item outcomes | `finance.invoice.issue`; version must be published | per-item `ZERO_OR_ONE`; restart never duplicates |
| Allocate settlement | `POST /finance/settlements/:id/allocations` | Explicit exact allocation | `finance.settlement.allocate`; currency, payer, learner match | `ZERO_OR_ONE`; atomic headroom compare |
| Apply credit / waiver | `POST /finance/credits`, `POST /finance/waivers` | Distinct ledger transitions | `finance.credit.apply` / `finance.waiver.apply` | `ZERO_OR_ONE` |
| Initiate provider payment | `POST /payments/intents` | Reserve and initiate against one named provider operation and account | `finance.provider.initiate`; operation admitted for the tenant; payer authority revalidated | `ZERO_OR_ONE` by `intent_id`/`idempotency_key` bound to operation, actor/scope and semantic digest |
| Provider callback | `POST /payments/providers/:operationId/callbacks` | Authenticated evidence intake | Signature over canonical bytes, tenant/account routing, replay guard (no user session) | replay-safe by provider event id |
| Reconcile operation | `POST /payments/intents/:id/reconcile` | Resolve indeterminate state from authoritative status | `finance.provider.reconcile` (survives revocation, cannot start effects) | `ZERO_OR_ONE` |
| Refund / reversal / dispute | `POST /finance/refunds`, `POST /finance/reversals`, `POST /finance/disputes` (+ approve and resolve) | Distinct adjustments with separation of duties | `finance.refund.*`, `finance.reversal.record`, `finance.dispute.manage` | `ZERO_OR_ONE`; headroom compare-and-set |

Error codes: `400` DTO, `401`, `403` capability missing, `404` uniform for out-of-scope ids, `409` publish/allocation/headroom conflict or in-use change, `422` missing currency, duplicate payer linkage, stale enrolment or unpublished version (per-item in batches), `429`; provider callback intake answers a generic acknowledgement without revealing why evidence was rejected. A provider intent returns `effect_id` and an explicit state (`reserved`, `indeterminate`, `settled`, `failed`) and never a client-trusted amount. OpenAPI regenerated through `swagger:export`; clients regenerated by the pinned scripts only.

### Existing operations in the live repository (current-state inventory, read-only evidence; not approval)

| Method | Path | Handler | Controller | Declared role/capability guard |
|---|---|---|---|---|
| `POST` | `/finance/invoices/pdf` | `invoicePdf` | `finance-documents.controller.ts` | ...FIN_ROLES |
| `POST` | `/finance/receipts/pdf` | `receiptPdf` | `finance-documents.controller.ts` | ...FIN_ROLES |
| `POST` | `/finance/receipts/email` | `receiptEmail` | `finance-documents.controller.ts` | ...FIN_ROLES |
| `POST` | `/finance/fee-reminders/trigger` | `trigger` | `finance-fee-reminder-trigger.controller.ts` | ...FIN_ROLES |
| `GET` | `/finance/fee-reminders/rules` | `listRules` | `finance-fee-reminders.controller.ts` | ...FIN_ROLES |
| `POST` | `/finance/fee-reminders/rules` | `createRule` | `finance-fee-reminders.controller.ts` | ...FIN_ROLES |
| `PATCH` | `/finance/fee-reminders/rules/:id` | `updateRule` | `finance-fee-reminders.controller.ts` | ...FIN_ROLES |
| `POST` | `/finance/fee-reminders/rules/:id/toggle` | `toggleRule` | `finance-fee-reminders.controller.ts` | ...FIN_ROLES |
| `DELETE` | `/finance/fee-reminders/rules/:id` | `removeRule` | `finance-fee-reminders.controller.ts` | ...FIN_ROLES |
| `GET` | `/finance/fee-reminders/logs` | `listLogs` | `finance-fee-reminders.controller.ts` | ...FIN_ROLES |
| `GET` | `/finance/fee-reminders/stats` | `stats` | `finance-fee-reminders.controller.ts` | ...FIN_ROLES |
| `POST` | `/finance/fee-structures` | `createFeeStructure` | `finance-fee-structures.controller.ts` | ...FEE_PROFILE_ROLES |
| `GET` | `/finance/fee-structures` | `findAllFeeStructures` | `finance-fee-structures.controller.ts` | ...FEE_PROFILE_ROLES |
| `GET` | `/finance/fee-structures/:id` | `findOneFeeStructure` | `finance-fee-structures.controller.ts` | ...FEE_PROFILE_ROLES |
| `PATCH` | `/finance/fee-structures/:id` | `updateFeeStructure` | `finance-fee-structures.controller.ts` | ...FEE_PROFILE_ROLES |
| `DELETE` | `/finance/fee-structures/:id` | `removeFeeStructure` | `finance-fee-structures.controller.ts` | ...FEE_PROFILE_ROLES |
| `GET` | `/finance/settings/gateways/:provider` | `getGateway` | `finance-gateway-config.controller.ts` | ...ADMIN_FIN |
| `POST` | `/finance/settings/gateways/:provider` | `setGateway` | `finance-gateway-config.controller.ts` | ...ADMIN_FIN |
| `POST` | `/finance/mpesa/initiate` | `mpesa` | `finance-gateway-payments.controller.ts` | ...PAYMENT_ROUTE_ROLES |
| `GET` | `/finance/mpesa/status/:checkoutRequestId` | `mpesaStatus` | `finance-gateway-payments.controller.ts` | ...PAYMENT_ROUTE_ROLES |
| `POST` | `/finance/stripe/create-intent` | `stripe` | `finance-gateway-payments.controller.ts` | ...PAYMENT_ROUTE_ROLES |
| `POST` | `/finance/payments/mtn/initiate` | `mtn` | `finance-gateway-payments.controller.ts` | ...PAYMENT_ROUTE_ROLES |
| `POST` | `/finance/payments/airtel/initiate` | `airtel` | `finance-gateway-payments.controller.ts` | ...PAYMENT_ROUTE_ROLES |
| `GET` | `/finance/bank-transfer/accounts` | `bankTransferAccounts` | `finance-gateway-payments.controller.ts` | ...PAYMENT_ROUTE_ROLES |
| `POST` | `/finance/bank-transfer` | `bankTransferRecord` | `finance-gateway-payments.controller.ts` | ...PAYMENT_ROUTE_ROLES |
| `GET` | `/finance/settings/mpesa` | `getMpesa` | `finance-gateway-settings.controller.ts` | ...ADMIN_FIN |
| `POST` | `/finance/settings/mpesa` | `setMpesa` | `finance-gateway-settings.controller.ts` | ...ADMIN_FIN |
| `POST` | `/finance/settings/mpesa/test` | `testMpesa` | `finance-gateway-settings.controller.ts` | ...ADMIN_FIN |
| `GET` | `/finance/settings/stripe` | `getStripe` | `finance-gateway-settings.controller.ts` | ...ADMIN_FIN |
| `POST` | `/finance/settings/stripe` | `setStripe` | `finance-gateway-settings.controller.ts` | ...ADMIN_FIN |
| `POST` | `/finance/settings/stripe/test` | `testStripe` | `finance-gateway-settings.controller.ts` | ...ADMIN_FIN |
| `POST` | `/finance/payment-gateways/:gatewayId/configure` | `configure` | `finance-gateway-settings.controller.ts` | ...ADMIN_FIN |
| `POST` | `/finance/payment-gateways/:gatewayId/toggle` | `toggle` | `finance-gateway-settings.controller.ts` | ...ADMIN_FIN |
| `POST` | `/finance/invoices/:id/cancel` | `cancel` | `finance-invoice-actions.controller.ts` | ...FIN_ROLES |
| `PUT` | `/finance/invoices/:id/void` | `void` | `finance-invoice-actions.controller.ts` | ...FIN_ROLES |
| `POST` | `/finance/invoices/:id/send-reminder` | `sendReminder` | `finance-invoice-actions.controller.ts` | ...FIN_ROLES |
| `PATCH` | `/finance/receipts/:id/verify` | `verifyReceipt` | `finance-invoice-actions.controller.ts` | ...FIN_ROLES |
| `GET` | `/finance/invoices/export` | `exportInvoices` | `finance-invoice-ops.controller.ts` | ...FIN_ROLES |
| `POST` | `/finance/invoices/bulk` | `bulkInvoices` | `finance-invoice-ops.controller.ts` | ...FIN_ROLES |
| `GET` | `/finance/invoices/:id/pdf-data` | `pdfData` | `finance-invoice-ops.controller.ts` | ...FIN_ROLES |
| `POST` | `/finance/invoices` | `createInvoice` | `finance-invoices.controller.ts` | UserRole.ADMIN, UserRole.FINANCE, UserRole.BURSAR |
| `GET` | `/finance/invoices` | `findAllInvoices` | `finance-invoices.controller.ts` | UserRole.ADMIN, UserRole.FINANCE, UserRole.BURSAR |
| `GET` | `/finance/invoices/recent` | `getRecentInvoices` | `finance-invoices.controller.ts` | UserRole.ADMIN, UserRole.FINANCE, UserRole.BURSAR |
| `GET` | `/finance/invoices/:id` | `findOneInvoice` | `finance-invoices.controller.ts` | UserRole.ADMIN, UserRole.FINANCE, UserRole.BURSAR |
| `PATCH` | `/finance/invoices/:id` | `updateInvoice` | `finance-invoices.controller.ts` | UserRole.ADMIN, UserRole.FINANCE |
| `GET` | `/finance/payer/payments/:id` | `status` | `finance-payer-payments.controller.ts` | ...PAYMENT_ROUTE_ROLES |
| `GET` | `/finance/payer/payments/:id/receipt` | `receipt` | `finance-payer-payments.controller.ts` | ...PAYMENT_ROUTE_ROLES |
| `GET` | `/finance/payment-gateways` | `listGateways` | `finance-payment-gateways.controller.ts` | ...FIN_ROLES |
| `GET` | `/finance/invoices/unreconciled` | `unreconciledInvoices` | `finance-payments-extra.controller.ts` | ...FIN_ROLES |
| `GET` | `/finance/invoices/:id/receipts` | `invoiceReceipts` | `finance-payments-extra.controller.ts` | ...FIN_ROLES |
| `GET` | `/finance/invoices/:id/payments` | `getInvoicePayments` | `finance-payments.controller.ts` | UserRole.ADMIN, UserRole.FINANCE, UserRole.BURSAR |
| `POST` | `/finance/invoices/:id/payments` | `recordSubscriptionPayment` | `finance-platform-writes.controller.ts` | UserRole.ADMIN, UserRole.FINANCE, UserRole.PLATFORM_ADMIN |
| `GET` | `/finance/invoices/unpaid` | `unpaid` | `finance-reconciliation-candidates.controller.ts` | UserRole.ADMIN, UserRole.FINANCE |
| `GET` | `/finance/invoices/:id/tenant` | `invoiceTenant` | `finance-students.controller.ts` | ...FIN_ROLES |
| `GET` | `/finance/invoices/:id/student-profile` | `invoiceStudentProfile` | `finance-students.controller.ts` | ...FIN_ROLES |
| `POST` | `/internal/mobile-money/settle` | `settle` | `mobile-money-settlement.controller.ts` | none declared in decorator |
| `GET` | `/internal/cron/payment-cleanup` | `run` | `payment-cleanup-cron.controller.ts` | none declared in decorator |
| `POST` | `/internal/stripe/reserve-subscription` | `reserve` | `stripe-settlement.controller.ts` | none declared in decorator |
| `POST` | `/internal/stripe/reconcile-subscription` | `reconcile` | `stripe-settlement.controller.ts` | none declared in decorator |
| `POST` | `/internal/stripe/apply-financial-effect` | `applyFinancialEffect` | `stripe-settlement.controller.ts` | none declared in decorator |
| `POST` | `/financial/fee-structures` | `createFeeStructure` | `financial-fee-structures.controller.ts` | 'admin', 'bursar' |
| `GET` | `/financial/fee-structures` | `findAllFeeStructures` | `financial-fee-structures.controller.ts` | 'admin', 'bursar', 'principal' |
| `PATCH` | `/financial/fee-structures/:id` | `updateFeeStructure` | `financial-fee-structures.controller.ts` | 'admin', 'bursar' |
| `DELETE` | `/financial/fee-structures/:id` | `deleteFeeStructure` | `financial-fee-structures.controller.ts` | 'admin', 'bursar' |
| `POST` | `/financial/invoices` | `createInvoice` | `financial-invoices.controller.ts` | 'admin', 'bursar' |
| `GET` | `/financial/invoices` | `findAllInvoices` | `financial-invoices.controller.ts` | 'admin', 'bursar', 'principal', 'parent', 'student' |
| `GET` | `/financial/invoices/:id` | `findOneInvoice` | `financial-invoices.controller.ts` | 'admin', 'bursar', 'principal', 'parent', 'student' |
| `PATCH` | `/financial/invoices/:id` | `updateInvoice` | `financial-invoices.controller.ts` | 'admin', 'bursar' |
| `POST` | `/financial/payments` | `recordPayment` | `financial.controller.ts` | 'admin', 'bursar' |
| `GET` | `/financial/payments` | `findAllPayments` | `financial.controller.ts` | 'admin', 'bursar', 'principal' |
| `GET` | `/financial/payments/:id/receipt` | `getReceipt` | `financial.controller.ts` | 'admin', 'bursar', 'principal', 'parent' |
| `POST` | `/financial/mpesa/stk-push` | `initiateMpesaPayment` | `financial.controller.ts` | 'admin', 'bursar', 'parent' |
| `GET` | `/financial/mpesa/status/:checkoutRequestId` | `checkMpesaStatus` | `financial.controller.ts` | 'admin', 'bursar', 'parent' |

### Cross-spec API conventions (features/README.md, items 1 to 7)

Route paths in this file are relative to the global `/api/v1` prefix (`backend/src/app-setup.ts`). Effectful mutations carry the `Idempotency-Key` header (SECURITY_SPEC 1.5; the existing `IdempotencyInterceptor` also accepts the legacy `X-Idempotency-Key`) plus a body `intent_id`, both bound to `catalogue_operation_id`, actor/scope and semantic digest. An error code here that is not already in `DOMAIN.CATEGORY.SPECIFIC` form is a working label that feature 53 registers in that form in `backend/src/common/errors/error-codes.ts`; statuses come from `ERROR_STATUS_MAP` (no `206`, no `423`). An operation the active profile does not admit answers the single registered disabled-operation response before any domain read (today `503 RELEASE_AUTHORITY_UNAVAILABLE` from `ReleaseAdmissionGuard`; target `RELEASE.OPERATION.DISABLED`, status OPEN O-53-4), and clients discriminate by `code`, never by HTTP status. Target lists are keyset-paginated, default 25 and at most 100 per page; an existing offset-paged route inventoried in this file is current state to migrate, not the target. Any rate limit named here is a provisional planning value applied as a per-route `@Throttle` override on the shared `PostgresThrottlerStorage` tiers (short 5 per 1 s, medium 30 per 10 s, long 120 per 60 s; SECURITY_SPEC 1.2), with counters shared across instances, fail-closed on counter-store failure, `429` with `Retry-After` and no existence leak, calibrated by LB-34.

## Screen Requirements

Portal only (MUI v7, same-origin `/api` BFF). Existing finance pages in this feature's declared D4 paths (live repo, read-only evidence): `apps/portal/src/pages/finance/FeeStructuresPage.tsx`, `FeeStructureManagement.tsx`, `FeeStructureSummaryCards.tsx`, `FeeProfiles.tsx`, `FeesManagement.tsx`, `FeesSummaryStats.tsx`, `FinanceInvoices.tsx`, `FeeRemindersPage.tsx` with `FeeReminderRulesTab.tsx` and `FeeRemindersLogsTab.tsx`, `BillingContactPage.tsx`, `AirtelMoneyPayments.tsx` and `AirtelPaymentsPage.tsx`; the reminder and provider pages are outside the first profile.

| View | Content | States |
|---|---|---|
| Fee drafts and versions | Draft editor with scope summary (school, period, cohort, currency, due rule); publish dialog stating "this version will be frozen"; version history | loading; empty; validation (ambiguity); error with request id; offline banner, nothing queued; denied; conflict |
| Issue obligations | Cohort preview from the frozen version; per-item results with refusals (missing currency, duplicate payer, stale enrolment); resume after interruption | partial (clearly), complete, resumed |
| Settlement and allocation | Settled value, unallocated value shown explicitly, allocation form with currency match | conflict, unallocated remainder |
| Payer view (later profile) | Exact fees and currency, safe alternatives, "reconciliation pending" instead of failure on timeout, no hardship scoring | pending, indeterminate, settled |
| Provider operations (disabled in V1) | Intent state, reconciliation, refund and dispute panels | indeterminate, reconciled |

Accessibility and inclusion: WCAG 2.2 AA; amounts always with currency; shared-device and low-literacy alternatives (icons plus text, clear safe alternatives); screen readers read money correctly; no UI claims "paid" before a ledger settlement; English only in the first profile (OWNER-UX-001).

---

## Data Model Requirements

**Scope columns and delivery path (cross-spec conventions 8, 9 and 18).** Every tenant-scoped table this file proposes or changes (parent, child, fact, event, grant and projection tables alike) carries `tenant_id` and, when school-scoped, the ADR-006 leaf `organization_id`, with composite same-scope foreign keys, even where a row below lists only its distinguishing columns; a `NULL` `organization_id` is never a wildcard, and a table without `tenant_id` must name a proposed closed catalogue class with server-derived scope and independent review. A row below that omits these columns is a defect, not an exemption. Migrations go only through `supabase/migrations/` with RLS enabled; because no D2-D5 task in `PRODUCT_DEVELOPMENT_TASKS.json` declares `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` or `packages/**`, delivering any table, column or regenerated client here needs the catalogue-level GRAPH-TASKS rebind first (graph scope rejects undeclared paths; `new_paths` does not widen it).

Current state (`backend/prisma/schema.prisma`): `fee_structures` (`amount` Decimal(15,2), `billing_frequency`, `grade_level_id`, `is_active`, nullable `organization_id`, `deleted_at`) has no draft, publish or version state and its amount is editable; `invoices` stores `subtotal`, `discount_amount`, `total_amount`, `amount_paid` and `balance` as mutable columns, `currency` default "KES" and nullable `organization_id`; `invoice_items` and `payment_plans`/`payment_installments` exist; `payments` has `status` default "completed" and a single `payment_reference` space; there are `mpesa_settings`, `payment_gateways`, `payment_gateway_settings`, `payment_events` and `bank_transfer_requests` tables; `refunds` has `amount` Decimal(10,2) and `currency` default "USD"; code holds a platform `DEFAULT_CURRENCY` of "KES". There is no immutable fee-version table, no cohort-batch receipt table, no provider-intent table with declared effect cardinality and no allocation table separate from the payment row.

Required target (migrations only; RLS on every table; `tenant_id` and `organization_id` (not null) on every row; reversible):

| Table | Key columns | Constraints |
|---|---|---|
| `fee_items`, `fee_policy_drafts` | scope (school, period, cohort, item), `currency`, `amount_minor`, `due_rule`, `discount_precedence_ref`, `version` | scope and currency not null; overlapping applicability excluded; editable only while draft |
| `fee_policy_versions` | `id`, `draft_id`, `version`, `published_by`, `published_at`, `content_digest` | immutable (no UPDATE or DELETE grant); unique (tenant_id, organization_id, version); publisher differs from the draft editor where policy requires |
| `obligation_batches` + `obligation_items` | `batch_id`, `item_intent_id`, `learner_id`, `payer_ref`, `fee_version_id`, `cohort_snapshot_ref`, `outcome` | unique (tenant_id, item_intent_id); cohort snapshot frozen at capture; refusals recorded per item |
| `obligations` + `obligation_lines` | `amount_minor`, `currency`, `source_item_id`, `fee_version_id` | immutable once issued; corrections append (Feature 18) |
| `ledger_allocations` (owned here; feature 18 reads it for corrections) | `id`, `tenant_id`, `organization_id`, `settlement_id`, `obligation_id`, `amount_minor`, `currency`, `intent_id` | currencies equal; total <= settlement and <= obligation headroom (constraint trigger); no auto-allocation row without a policy |
| `ledger_adjustments` (credit, waiver, refund, reversal) | `kind`, `source_id`, `amount_minor`, `currency`, `requested_by`, `approved_by`, `headroom_ref` | approver differs from requester; headroom compare-and-set; append-only |
| `provider_intents` | `id`, `tenant_id`, `organization_id`, `catalogue_operation_id`, `provider_account_ref`, `intent_id`, `idempotency_key`, `semantic_digest`, `effect_id`, `state`, `reserved_minor`, `currency` | unique (tenant_id, intent_id) and (tenant_id, effect_id); state in (reserved, indeterminate, settled, failed); one charge effect |
| `provider_evidence` | `intent_id`, `provider_event_id`, `received_at`, `canonical_digest`, `verification`, `kind` | unique (provider_account_ref, provider_event_id); replay-safe; evidence is not settlement |
| `provider_settlements` | `intent_id`, `account_ref`, `amount_minor`, `currency`, `evidence_id` | created only from conclusive authenticated evidence; one per intent |
| `due_policies` | versioned grace, notice, fairness, partial-value, dispute and appeal rules | absent policy -> no overdue consequence |

Migration backfills versions (one `legacy` version per active fee structure), obligations from invoices, settlements and allocations from payments, and provider intents from gateway records; rows missing school, currency or provenance are quarantined and never defaulted (the compiled `DEFAULT_CURRENCY` is removed once every row has an explicit currency). `balance` and `amount_paid` become derived projections before contraction. No generated Supabase types or client files are hand-edited. Decimal money serialises as a JSON string; the target stores integer minor units plus currency.

---

## Security, Privacy & Offline

**PII and data classes:** payer names, phone numbers and payment references are personal and financial data; payment-plan and hardship information is private; provider identifiers and callback payloads are financial evidence; **secret-bearing classes** are provider credentials, signing keys and merchant secrets (out of this feature: provider custody under BP-INT-PROVIDER-001); raw card data is never captured by any BrightPath client, log, queue, telemetry stream or store (BP-CAND-0450).

**Audit events:** `finance.fee.drafted|published`, `finance.obligation.batch.started|item.issued|item.refused|completed`, `finance.allocation.created`, `finance.credit.applied`, `finance.waiver.applied`, `payment.intent.reserved|indeterminate|settled|failed`, `payment.evidence.accepted|rejected` (reason class only), `payment.reconciled`, `finance.refund.requested|approved|processed`, `finance.reversal.recorded`, `finance.dispute.opened|resolved`, `finance.access.denied` (identifier-free).

**Threats specific to this feature:** callback forgery, replay and canonicalisation attacks, wrong-merchant or cross-tenant routing, client-chosen amount or callback identity, double charge on retry or timeout, callback-before-initiation, premature success labels, allocation races and over-allocation, in-place edit of issued invoices, discounts applied without policy, debt used to deny education, reminder spam to payers, and exposure of payer history across sibling schools.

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
- **Scale (planning, profile section 9):** up to 1,500 learners; an issuance cohort is the order of the whole roster and must be processed in resumable bounded chunks with one transaction per item; no unbounded query and no silent cap.
- **Exactness and rounding:** integer minor units; rounding comes only from the school's written policy and is versioned; no floating point in the money path.
- **Concurrency:** publish, issue, allocate, credit, waiver, refund and reversal are serialised per source by compare-and-set or row lock; provider intents are unique per `intent_id` and `effect_id`; verified under parallel load in D5.
- **Provider timing:** provider timeout and retry budgets, callback acknowledgement time and reconciliation cadence are provider-decision values (BLUEPRINT.md 9.4), OPEN until a provider operation is admitted; no figure is invented here.
- **Availability and RPO/RTO:** an acknowledged obligation or settlement is durable; manual recording and the paper receipt book are the fallback; platform backup targets apply (LB-32). Platform RPO/RTO are evidence-gated (OWNER-OPS-001-TARGETS): no RPO or RTO figure is stated until 7 green backup nights and one real-artifact restore on the production project exist; afterwards RTO 4 h / RPO 24 h are targets claimable only while the backup heartbeat is green (no more than 26 h since the last success), the latest real-artifact restore receipt is no more than 35 days old and the school keeps paper registers and receipt books, and the RTO is replaced by the measured staging-drill value plus 50 percent.
- **Localisation:** English only in the first profile; one currency in V1 with exact minor units; the data model supports many; due dates in the school timezone and calendar; payer-facing wording must work on shared, low-literacy devices.
- **Data retention:** finance facts follow the finance retention class that counsel sets (LB-08, OPEN); provider evidence retention is set by the provider decision.

---

## Observability & Operations

Every operation emits a redacted structured log line (operation id, request id, tenant and school as opaque ids, outcome class, latency; never request bodies, credentials, tokens or personal data), a counter and latency histogram by outcome, and an audit fact for protected mutations (BP-AUDIT-WRITE-001). Authorization denials are counted and logged without protected identifiers or payloads. Production signals follow BP-GLOBAL-AC-011: user-outcome success, failures, latency, traffic, saturation, queue and reconciliation age, and denials, without high-cardinality or personal-data labels. OWNER-OPS-001 is DECIDED (OWNER_DECISIONS_2026-10-07): the journey objective is 99.5 percent of school-hours probe intervals healthy over the 28-day observation window (an objective, not an SLA), on-call is the solo operator in school hours with paper registers and the paper receipt book as fallback, and the evidence-gated recovery targets are RTO 4 h and RPO 24 h. Per-signal alert thresholds below are proposals that the profile confirms (LB-26, LB-33); product analytics and session replay stay off for the first school (LB-26).

Feature-specific signals: counters for `finance.obligation.item.issued|refused` by reason class, `finance.fee.published`, `finance.allocation.created|refused`, `payment.intent.reserved|indeterminate|settled|failed`, `payment.evidence.accepted|rejected` by reason class, `finance.credit.applied`; gauges for oldest indeterminate intent, oldest unallocated settled value and reconciliation age (no payer or learner labels); the user-outcome signal is time from money received to allocated settlement. Invariant alarms (must be zero): a settled fact without conclusive evidence, a double charge effect per intent, an invoice edited after issue, and an education or document restriction caused by payment state. Callback rejection spikes are a security signal. Proposed thresholds (confirmed or replaced by the profile, owner: the solo on-call operator): every invariant alarm pages immediately on the first occurrence; an issuance batch in `running` with no item progress for 15 minutes warns and for 60 minutes pages; settled value unallocated for more than 5 school days warns the finance preparer (a work-queue signal, not an incident); `finance.allocation.refused` or `finance.obligation.item.refused` above 20 percent of attempts in one hour (minimum 10 attempts) warns; any `finance.access.denied` burst above 3 times the trailing 7-day hourly median for one tenant warns; when a provider is admitted, an `indeterminate` intent older than 30 minutes warns and older than 24 hours pages, and callback rejections above 5 percent of callbacks in 15 minutes page as a security signal. Provider alerts and disable control are provider-decision items. Runbook entries: resume an interrupted issuance batch, reconcile an indeterminate intent, contain a provider outage (disable the operation, keep reconciliation), correct a wrong obligation by appended credit or supersession, and the paper-receipt fallback. Support tooling: audit search by intent, batch, version or settlement id; no tool edits a ledger row.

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
| Issuance worker killed mid-batch | Batch state `running`; items without outcomes | Batch shows issued, refused and not-yet-run items separately | Item `intent_id` stable; resume skips issued items and never recaptures a different cohort | Resume the batch; fix refusals and issue them in a new batch |
| Concurrent publish of one draft | Unique version and compare-and-set | Second publisher receives the frozen version | One exact version frozen | None |
| Provider accepted but response lost | Timeout after possible effect | Payer sees "reconciliation pending", never failed or paid | Intent stays `indeterminate` with its reservation; no blind retry; second charge impossible by `ZERO_OR_ONE` | Reconcile from authoritative status or authenticated callback |
| Callback before initiation response, duplicate or reordered | Provider event id and state machine | No visible change beyond state | One settled effect per intent; replay returns the recorded result | None needed |
| Forged or altered callback | Signature/canonical-bytes verification fails | Generic acknowledgement; no state change | Rejected evidence is recorded by reason class only | Security review if rate spikes; provider contact |
| Profile or role revoked after initiation | Capability check on new effect | New initiation denied | Reconciliation path stays executable; no new effect can start | Reconcile, then correct or refund under separation of duties |
| Allocation or refund races | Headroom compare-and-set | Loser sees the current remaining value | At most one valid effect; conserved totals | Re-prepare against the new remaining value |
| Provider outage | Provider health and error classes | Payers see a safe alternative (manual payment path) and no failure label for settled money | Operations stay indeterminate or are not started; nothing repeats | Disable the operation by kill switch; reconcile after recovery |

---

## Rollout, Migration & Feature Flags

Release-profile gating comes first: a requirement not named by an approved profile has no reachable success path (BP-RELEASE-AC-001), so this feature ships dark. Nothing is activated by deploying code; activation is the ADR-007 runtime envelope plus the owner's trust decisions (TRUST-R1 by 2026-10-30, TRUST-R2 by 2026-11-16, PROFILE-R1 by 2026-11-06), and no live Supabase action happens before development and testing are complete (owner policy 2026-09-29). Schema changes follow expand/contract: add nullable or new tables and backfill first, dual-read behind the flag, switch reads, then contract in a later release; every migration has a rehearsed rollback or forward-recovery path (BP-GLOBAL-AC-010). A kill switch disables the feature's routes server-side and leaves data intact.

Order: (1) add the new tables empty with RLS and `tenant_id`/`organization_id`; (2) backfill one `legacy` published version per active fee structure, obligations from invoices (with currency from the tenant setting where explicit, else quarantine), settlements and allocations from payments, and intents/evidence from gateway records; (3) make `balance` and `amount_paid` derived projections and compare with stored values in a non-production environment; (4) introduce draft and publish in the portal and switch issuance to the batch operation with item identities; (5) leave provider code dark: no provider operation is registered in the catalogue for the first-school profile, and the existing provider routes answer a disabled response behind the flag rather than rely on a guard alone; (6) contract: drop stored balance columns, in-place amount edits and the compiled `DEFAULT_CURRENCY` in a later release. Flags: `finance.fee-versions`, `finance.obligation-batches`, `finance.provider-intents` (off in V1), each default off. Kill switch answers the standard disabled response and leaves data intact; the manual receipt book is the operating fallback. Rollback: steps 1-3 additive; step 4 reversible by flag while legacy columns remain written. First-school note: rows 36, 37 and 39 wait for PROFILE-R1 and the school's fee schedule (LB-07-FINANCE, 2026-11-13); the profile also needs a decision on how a fee version is published (see Blueprint Reconciliation).

---

## Dependencies, Risks & Open Questions

**Upstream:** [Feature 21 — Identity relationships](feature-21-identity-relationships.md) (payer relationships), [Feature 22 — Learner membership](feature-22-learner-membership.md) (frozen cohorts), [Feature 24 — Locale and jurisdiction policy](feature-24-locale-policy.md) (levels and calendar), BPA-RECORD-BOUNDARIES (calendar, cohorts, enrolment), BP-INT-PROVIDER-001 (BPB-PROVIDER-CUSTODY) and the provider decisions (named country, currency, product, version, account), OWNER-FINANCE-001, OWNER-PROVIDER-001, OWNER-API-001 (idempotency of issue), ADR-007. **Downstream:** [Feature 18 — Finance adjustments](feature-18-finance-adjustments.md) (corrections, reporting), [Feature 23 — Library](feature-23-library.md) (fines use the ledger), library, transport and boarding charges.

| Risk | Mitigation |
|---|---|
| Existing provider code (M-Pesa, MTN, Airtel, Stripe, bank transfer) is reachable or mistaken for admitted | No catalogue operation in V1; routes answer disabled behind a flag; provider decisions required per operation |
| Fee amounts are editable in place and invoices store mutable balances | Immutable fee versions; derived projections; contract |
| `DEFAULT_CURRENCY` and nullable currency or school columns make exactness depend on defaults | Required currency and school; quarantine unresolved rows; remove the constant |
| Reminders and auto-match exist without an approved due-policy or proposal-only matching | Due-policy gate; auto-match becomes a proposal needing review (BLUEPRINT.md 12.5) |
| The profile enables invoice issue from a fee version but lists no row that publishes one | OPEN below; decision required before PROFILE-R1 |
| Delegated finance decisions are not owner-approved | Treated as proposals; receipts tracked |

| Open question | Owner | Due |
|---|---|---|
| How a fee version is published in the first profile: `BP-FEE-POLICY-PUBLISH-001` and `BP-FEE-POLICY-DRAFT-001` are unlisted while rows 36 and 37 depend on an approved fee version (`DECISION::BP-FEE-POLICY-PUBLISH-001`). Recommended default: add both rows to list A, because OWNER-FINANCE-001 already requires a preparer-drafts / different-approver-publishes split that only these two rows express; until decided, obligation issuance stays disabled rather than issuing from an unpublished fee | Owner with the independent LB-06 subset review | PROFILE-R1 2026-11-06 |
| The school's fee schedule, accepted methods, receipt-book practice and approver roles | School via owner (LB-07-FINANCE) | 2026-11-13 |
| Whether any provider operation is ever admitted (named country, currency, product, version, account) | Owner (OWNER-PROVIDER-001 extension) | Before any provider work; post-launch |
| Allocation policy (priority, currency compatibility), discount eligibility, due-policy grace and notice | School via owner (LB-07) | 2026-11-13 |
| Retention and tax stance | Counsel via LB-08 | PROFILE-R1 2026-11-06 |
| Disposition of the `PENDING` global cells listed in FR-030, starting with `BP_GLOBAL_AC_005` on rows 36, 37 and 39. Recommended default: `APPLIES`, satisfied by the online-only states of FR-006 and FR-013 with the LB-18 receipt as evidence | Independent LB-06 reviewer, then owner | PROFILE-R1 2026-11-06 |

---

## Testing Strategy & Quality Gates

Every executable anchor of this feature is a Jest case in the backend. The acceptance criteria are server-boundary invariants (scope refusal, idempotency, concurrency, append-only history, no automatic consequence), and under CLAUDE.md rule 8 and ADR-006 client guards and screens are presentation controls only, so NestJS is the authoritative surface that must prove them; the graph also declares no `.test.tsx`, Playwright or Flutter test path for these tasks. A portal state or accessibility anchor would need a UI-provable criterion plus a Vitest file under `new_paths` in `features/anchors/<FEATURE-ID>.json`; none is invented here, and the screen states in the Screen Requirements section are verified by the accessibility checks below and the D4/D5 review rather than by an anchor. Pyramid and ownership by graph task:

| Layer | Graph task | What it proves | Anchor files (count of cases) |
|---|---|---|---|
| Specification trace | PRODUCT-D1-BPA-FINANCE-COLLECTION | every requirement and AC of this file is traceable to PRODUCT_SPEC (SPEC-CASE requirement-trace) | `requirement-trace` (69) |
| Unit: policy helper | PRODUCT-D2-BPA-FINANCE-COLLECTION | the nonactivating, versioned policy-input and target-contract boundary behaves per the AC without enabling any operation | `backend/src/common/graph-finance-collection-policy-helper.spec.ts` (69) |
| Unit and contract: server trust/data primitives | PRODUCT-D3-BPA-FINANCE-COLLECTION | DTO validation, explicit tenant/school/resource predicates, idempotency and OpenAPI contract of the server primitives | `backend/src/finance/credit-note-redemption.controller.spec.ts` (3); `backend/src/finance/dto/create-fee-structure.dto.spec.ts` (1); `backend/src/finance/dto/update-fee-structure.dto.spec.ts` (1); `backend/src/finance/finance-fee-reminders.controller.spec.ts` (1); `backend/src/finance/finance-fee-structures.controller.spec.ts` (3); `backend/src/finance/finance-gateway-payments.controller.spec.ts` (11); and 9 more files |
| Integration: joined journey | PRODUCT-D4-BPA-FINANCE-COLLECTION | primitives compose into the admitted portal journeys with the right states and no direct provider access | `backend/src/finance/bulk-invoice-idempotency.helper.spec.ts` (8); `backend/src/finance/credit-note-apply.helper.spec.ts` (3); `backend/src/finance/credit-overcredit-guard.spec.ts` (1); `backend/src/finance/fee-structures.service.spec.ts` (5); `backend/src/finance/finance-fee-reminders.service.spec.ts` (1); `backend/src/finance/finance-gateway-payments.service.spec.ts` (11); and 8 more files |
| Acceptance, adverse and mutation | PRODUCT-D5-BPA-FINANCE-COLLECTION | the AC holds in the target environment, adverse cases are refused, and each controlling check fails when mutated | `backend/src/common/graph-finance-collection-acceptance.spec.ts` (69) |

Gates that must pass before any anchor is claimed (CLAUDE.md verification battery; no result is claimed by this spec):
- Backend authoritative run: verify `docker info` first (a dead daemon gives a false green), then `node scripts/canonical-backend-verification.mjs run` and, immediately before reporting, `node scripts/canonical-backend-verification.mjs check`; coverage gate 99/99/99/81 (lines/statements/functions/branches).
- Fast mirror `bash scripts/ci-local-gates.sh`, including the `tsc` gate (ts-jest is transpile-only, so type errors do not fail unit tests), lint, the god-file caps and the semgrep invariants ratchet (`bash scripts/semgrep-invariants-ratchet.sh`; the finding count may never exceed `.semgrep-baseline`).
- OpenAPI freshness: `cd backend && npm run swagger:export`; the `openapi-freshness` gate fails a PR that changes controllers or DTOs without the regenerated `backend/openapi.json`; the TypeScript and Dart projections are regenerated only by the pinned scripts.
- Portal pages touched by D4: `pnpm --filter @brightpath/portal test` (Vitest), MUI only, no direct Supabase business-data calls.
- Mutation proof for every controlling check (BP-GLOBAL-AC-012): revert the guard, watch the anchor fail, restore, watch it pass; the receipt is retained with the anchor, and no skip, mask or implementation-authored assertion is sole proof.
- Real database: migrations and RLS are exercised against a disposable PostgreSQL through the canonical runner, with the non-bypassing role used for RLS negatives and the service role used to prove the backend adds its own predicates; where the runner cannot supply it the item stays OPEN rather than being mocked.
- Load, device and network budgets: profile evidence (UX_SPEC section 9), OPEN until measured; Flutter and device tests are not applicable to the first-school profile.
- List A screens (fee items, obligation issuance with per-item refusals and resume, settlement allocation with unallocated remainder) MUST additionally have Vitest component tests with axe checks for the loading, empty, partial, error, offline, denied and conflict states before PROFILE-R1, declared under the D4 `new_paths` of `features/anchors/BPA-FINANCE-COLLECTION.json` when the graph catalogue admits a UI-provable criterion; until then they are DoD items with retained evidence, never optional.
- Rate limits (provisional, calibrated by LB-34 for a school behind one shared NAT): issuance batch creation 5 per principal per 10 minutes, allocation, publish, credit and waiver on the shared `medium` tier (30 per 10 s per verified principal) through `PostgresThrottlerStorage`; provider callback intake throttled per provider account identity, never per caller header; a 429 carries `Retry-After` and reveals nothing about the resource.

Feature-specific cases D3 to D5 must follow the finance evidence matrix of BLUEPRINT.md 9.9, each with a real red/green mutation: (1) exact decimal rounding and multi-currency refusal; (2) duplicate and concurrent invoice cohorts, kill-after-commit-before-ack, enrolment change after capture, missing currency, duplicate payer linkage, stale enrolment and policy; (3) draft cannot issue; concurrent publish; edit authority cannot publish; (4) tenant, school and payer IDOR; (5) over-, under- and unallocated value; concurrent allocation; no automatic allocation without policy; (6) credit, waiver, refund and reversal races on one source; (7) callback authentication and canonicalisation (changed bytes, account routing, timestamp, nonce), replay, callback-before-initiation, duplicate, reordered, late success and conflicting status; (8) timeout, lost response and provider outage staying indeterminate with no second charge; (9) revoked profile, subscription or role after initiation with reconciliation still possible; (10) inbound-only approval cannot payout, mandate or refund; (11) raw card-data and provider-credential canaries across clients, logs, queues, telemetry and stores; (12) due-policy absent with a timezone-boundary crossing yields no label, reminder, penalty or restriction; (13) client redirect, SMS or STK/USSD claims never settle. Load: cohort issuance at roster scale in bounded chunks; no latency figure asserted (OPEN).

---

## DevSecOps & Supply Chain

STRIDE per operation family (mitigations name the control that the anchors prove):

| Operation family | Spoofing | Tampering | Repudiation | Information disclosure | Denial of service | Elevation of privilege |
|---|---|---|---|---|---|---|
| Fee policy and issuance | Preparer and publisher are distinct verified principals | Published versions immutable; item identities unique; cohort snapshot frozen | Audit of every draft, publish and issuance item | Payer and learner data minimised; per-item refusals reveal no other payer | Chunked bounded batches; throttled | Draft authority cannot publish; issuance requires a published version |
| Allocation and adjustments | Actor from the verified session | Headroom compare-and-set; append-only adjustments | Atomic audit with ledger identity | Scope predicates; no cross-school payer history | Bounded concurrent adjustments per source | Preparer cannot approve; credit or waiver cannot impersonate payment |
| Provider initiation | Payer authority revalidated; operation admitted per tenant | Amount, currency, callback identity and account bound server-side; client chooses none | Intent and effect ids recorded; replays reproduce the same effect | No raw card data or secrets in any client, log, queue or store | Quota reservation before provider contact; throttled | Inbound collection approval does not admit payout, mandate or refund |
| Provider callbacks and reconciliation | Signature over canonical bytes; tenant and account routing | Replay-safe unique provider event id; one state machine | Rejections recorded by reason class only | Generic acknowledgement; no oracle for why evidence failed | Callback intake rate-limited and bounded | Evidence is not settlement; reconciliation survives revocation but cannot start effects |
| Overdue and payer UX | Payer identity verified | Due-policy versioned | Reminder and restriction decisions audited | No hardship score; private terms not shown to academic roles | Reminder volume bounded by policy | Payment state never gates education, health or safeguarding |

OWASP API Security Top 10 (2023) mapping: API1 broken object-level authorization and API5 broken function-level authorization are answered by the explicit tenant/school/resource predicate plus capability per operation and the uniform not-found; API2 broken authentication by the ADR-005 BFF session (opaque HttpOnly cookie, CSRF contract, no provider token in browser JavaScript); API3 broken object property-level authorization by per-partition response allowlists and DTO whitelisting; API4 unrestricted resource consumption by pagination (max 100), bounded payloads and per-route throttling (limits are provisional until LB-34); API6 unrestricted access to sensitive business flows by idempotent, reviewed workflows; API7 SSRF is not applicable (no server-side fetch of caller URLs in this feature); API8 security misconfiguration by Helmet and the SECURITY_SPEC header policy; API9 improper inventory management by OpenAPI as the single operation inventory and release-profile discovery (LB-12); API10 unsafe consumption of APIs by treating any provider data as untrusted and unverified until reconciled.

Tooling and supply chain: the semgrep rules live in `.claude/semgrep/brightpath-invariants.yml` and run as a ratchet; new invariants for this feature are added there, never as one-off scripts. Secrets are never in code, fixtures or logs; provider credentials stay in custody outside this feature and rotate through the provider-custody process. This feature introduces no new third-party dependency by design; if D3 needs one, record licence, maintenance status, known CVEs and a pinned lockfile entry first, and regenerate the SBOM (once feature 80, BPB-SECURITY-KEYS-SUPPLY-CHAIN, delivers the SBOM generator; none exists in `scripts/` or `.github/workflows/` today, only `scripts/check-production-licenses.mjs`). Service roles are least-privilege: the backend `service_role` is used only through the Prisma service with explicit predicates, and no client receives a service key. A signed-release impact exists only through ADR-007: this feature adds catalogue operations that stay unlisted until the owner's trust decisions.

Dependencies: none new; no provider SDK is added to the first-school build, and any later provider client is added only with a provider decision recording licence, maintenance, CVE posture and a pinned lockfile entry. Secrets: provider credentials and signing keys stay in provider custody (BP-INT-PROVIDER-001), are never in code, fixtures, logs or clients, and rotate under the custody process. Semgrep rules to add under `.claude/semgrep/brightpath-invariants.yml`: fail any settled-state write outside the evidence/manual recording helpers, any float arithmetic on money, any currency default literal, any UPDATE of an issued obligation or published version, any client-supplied amount, callback identity or merchant in a provider request builder, any provider import reachable from a first-school build target, and any payment-state read in education, document or progression gates.

---

## Code Quality & Consistency

Layering is controller -> service -> helper: controllers validate DTOs and delegate (cap 150 lines), services orchestrate (cap 200 lines), and scope predicates, transitions and policy rules live in extracted `-helper.ts` / `-guard.ts` files (uncapped); portal sources stay under 300 lines per file by extracting components and hooks. The god-files guard denies growing an over-limit file, so plan edits under the caps. Errors use the registered error envelope and codes (BP-ERROR-CONTRACT-001); ids follow BP-IDENTIFIER-CONTRACT-001. Never hand-edit generated files (`apps/portal/src/integrations/supabase/types.ts`, `client.ts`, `supabase/config.toml`, generated OpenAPI clients); regenerate through the pinned scripts and review the whole diff. Naming follows the existing module conventions (`<module>.controller.ts`, `<module>-<concern>.helper.ts`, DTOs under `dto/` with `*.dto.spec.ts`).

Existing modules to reuse and extend (from the D3 write paths): `backend/src/billing`, `backend/src/billing/dto`, `backend/src/finance`, `backend/src/finance/dto`, `backend/src/financial`. Reuse `common/organization-scope.helper`, `common/keyset-pagination.helper` and `common/tenant-timezone.util` rather than re-implementing scope, paging or timezone logic.

Concrete reuse: keep `exact-decimal.helper.ts`, `IsExactMoney`, `bulk-invoice-idempotency.helper.ts`, `bulk-invoice-applicability.helper.ts`, `bulk-invoice-preflight.helper.ts`, `fee-catalog-lock.helper.ts`, `credit-overcredit-guard.ts`, `captured-cash-quarantine.helper.ts`, `financial-mpesa-idempotency.helper.ts`, `financial-mpesa-settlement.guard.ts` and `delayed-provider-settlement-headroom.spec.ts` as patterns for the new helpers (`fee-version-publish.helper.ts`, `obligation-batch-item.helper.ts`, `ledger-allocation.helper.ts`, `provider-intent.helper.ts`, `provider-evidence-verify.helper.ts`, `provider-reconcile.helper.ts`); do not grow the existing finance controllers and services in place, and split the 552-file finance module along these new seams. Remove `DEFAULT_CURRENCY` use once every row carries a currency. Portal finance pages must be split below 300 lines per file as they change; amounts are exact decimal strings with a currency code, never JavaScript numbers.

---

## UX Content, Design System & Accessibility

Web uses MUI v7 only (`sx` or `styled()`, no Tailwind in new code) with the portal theme tokens; native Material 3 is not in scope for the first-school profile. Information architecture follows ROUTE_CLASSIFICATION.md (admin workflows under `/portal/*`); navigation and discovery show only operations the active release profile lists, and a deep link to a disabled operation is denied by the server. Copy is plain language: every error says what happened and what to do next, never blames the user and never exposes internal ids or provider text (UX_SPEC). Required screen states for every view: loading, empty, partial, error, offline, stale, denied, conflict, success. Localisation and RTL readiness: strings externalised, no concatenated sentences, plural and gender formatting through the message system, long and multi-part names and non-Latin scripts supported, dates and numbers formatted by locale in the school timezone; the first profile ships English only (OWNER-UX-001). Responsive and low-bandwidth: usable at phone width on a current low-end Android in Chrome, no unbounded lists or images, skeletons instead of spinners that hide layout, and no feature depends on a service worker.

Accessibility checks (WCAG 2.2 AA, BP-GLOBAL-AC-008) and how they are tested: keyboard-only completion of each journey (Vitest plus manual script), accessible names, roles and live regions for status and conflict messages (testing-library queries by role), colour contrast of tokens (design token check), target size at least 48 x 48 CSS px on web and 48 dp on native (UX_SPEC section 7; the WCAG 2.2 24 x 24 px floor only as a recorded exception), focus order and focus return for dialogs, reduced motion, screen-reader pass on the primary journeys (NVDA with Chrome) recorded as profile evidence, and error identification in text rather than colour alone.

Copy examples: publish "Publishing freezes this fee for {period}. Existing invoices do not change."; item refusal "Not issued: no currency set for this fee."; settlement pending "We are checking this payment. This can take a few minutes. Do not pay again."; unallocated "{currency} 2,000 received and not yet applied to a fee." (the currency code comes from the settlement record; no currency is hard-coded in copy, CLAUDE.md rule 7); overdue wording is shown only when an approved policy exists and never implies a child is penalised. Payer screens use icons plus text, large targets and a safe alternative path (pay at the school office) on every payment step.

---

## Compliance & Data Governance

Governing decisions are LB-08 (legal and privacy matrix, retention, lawful basis, rights handling) and the planning default of a standalone, staff-only, English-medium day school whose country is the owner's one outstanding fact (LB-04-FACTS). No legal period, lawful basis or cross-border conclusion is asserted here; each is a planning value for counsel. The platform principles that apply to every data class below: minimise at collection, bind to a purpose, redact from telemetry, encrypt as required, retain and delete under the approved data-class policy, and keep an audit trail of protected mutations (BP-GLOBAL-AC-007).

| Data class | Treatment |
|---|---|
| Payer names, phone numbers, payment references | Personal and financial data; minimised; visible to authorized finance roles and the payer for delegated obligations |
| Fee policies and obligations | School financial records; retained as immutable history under the finance retention class (LB-08, OPEN) |
| Provider evidence and identifiers | Financial evidence; retention set by the provider decision; never raw card data |
| Payment-plan and hardship information | Private finance data; not exposed to academic, counselling or conduct roles |
| Reminder and contact preferences | Consent or other basis required where applicable; approved collection policy only |
| Audit facts | Opaque ids and operation names |

Lawful basis and consent: school-as-controller for fee administration; provider processing of payer data needs a controller-processor or controller-controller analysis per provider (counsel, LB-08). BrightPath computes no tax and gives no legal or accounting judgment. Retention and deletion: financial history is retained; rights handling appends corrections and reconciles copies. Subject access and export: manual through the school in V1. Cross-border transfer: the hosting region (J-C06) and any provider's processing location are OPEN pending the country fact and counsel's transfer analysis. Processor obligations: Vercel and Supabase under the agreement; no payment processor in the first profile.

---

## Documentation & Support

API documentation is the generated OpenAPI/Swagger from DTO and decorator metadata (`backend/openapi.json`); every new endpoint carries summary, DTO schemas, error responses and an example. Docs to update in the same change as the code: `docs/architecture/ROUTE_CLASSIFICATION.md` for new portal routes, `docs/architecture/RBAC.md` for the capability additions, `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv` only through the governed graph process, and the living reference for the feature. Release notes name the profile row and state plainly whether the operation is enabled. Training material and support routes are written only for operations the active profile enables. For the first school, rows 36, 37 and 39 (fee item, obligation issuance, allocation) are proposed ENABLED in list A; if PROFILE-R1 approves them, a one-page finance preparer guide for exactly those three journeys (with the paper-receipt fallback and the "unallocated value" explanation) and the runbook entries above ship with the release; nothing else in this feature gets an end-user guide.

When enabled: a finance preparer guide (draft, publish, issue, allocate), a payer-facing explanation of what each payment state means, and, per admitted provider, a provider runbook (disable control, alerts, reconciliation). `docs/architecture/RBAC.md` records the finance capabilities and separation of duties; `docs/architecture/INTEGRATIONS.md` records that no provider is available until its decision exists. Until enabled, no end-user guide ships.

---

## Blueprint Reconciliation

Normative spans: BLUEPRINT.md 2.1 and 2.7 (versioned mutable state; separate exact-money aggregates), chapter 9 preface and 9.1 (separate immutable facts; derived as-of projections), 9.2 (draft versioned fee policy, distinct publish transition, idempotent cohort invoicing, due dates in the school timezone, overdue consequences disabled until policy), 9.4 (provider settlement: separately enabled named operation, authenticated callbacks, indeterminate state), 9.5 (automatic allocation off unless policy; adjustments under headroom and separation of duties), 9.9 (acceptance evidence), 12.5 (manual evidence never impersonates provider success; matching is a proposal), 17.6 (finance and provider effects), and candidates BP-CAND-0202 and 0319 (offline and client-redirect rules).

**Resolved points**
- Blueprint chapter 9 states no finance operation is product-approved or profile-enabled; the profile (a later, unapproved draft) proposes rows 36, 37 and 39. Resolved as in Feature 18: timing, not a safety conflict; the rows stay OPEN until PROFILE-R1.
- OWNER-FINANCE-001 says the preparer of a fee-policy draft is not the approver who publishes it, which presupposes draft and publish transitions; FIRST_SCHOOL_PORTAL_V1 lists neither `BP-FEE-POLICY-DRAFT-001` nor `BP-FEE-POLICY-PUBLISH-001`, while row 37 issues obligations "from a fee version" and the PRODUCT_SPEC ACs (BP-BLUEPRINT-0251-R01/R02) require a frozen published version. **This is a genuine gap in the proposed profile, not resolved here:** either `BP-FEE-ITEM-001` is read to include versioning and publication (which contradicts the existence of the separate publish requirement), or the profile adds the two rows. OPEN (decision id `DECISION::BP-FEE-POLICY-PUBLISH-001`), for the independent LB-06 subset review.
- Blueprint 9.5 says "oldest first" is not a universal default and automatic allocation is off; OWNER-FINANCE-001 makes allocation an explicit preparer act. Consistent.
- Blueprint 9.4 permits named mobile-money providers only as separately admitted operations; the profile enables none; discovery-document names (M-Pesa and others) are candidates, not availability (CLAUDE.md rule 7). Consistent.
- OWNER-FINANCE-001 disables credit, waiver, refund and discount rows and routes such events through `BP-FIN-CORRECTION-001`; PRODUCT_SPEC defines separate credit, waiver, refund and reversal requirements (list B/C). Resolved: the profile narrows which are enabled; the requirements stay.

**Contradictions between the live code and the Blueprint spans**
- `fee_structures.amount` is editable and there is no draft/publish/version state (9.2).
- `invoices.balance` and `amount_paid` are stored mutable columns (9.1) and invoice `currency` defaults to "KES"; `refunds.currency` defaults to "USD"; mixed Decimal precisions.
- A platform `DEFAULT_CURRENCY` constant of "KES" stands in for a missing currency (9.1: explicit currency; CLAUDE.md rule 7: no activation defaults).
- Auto-matching reconciliation (`/finance/reconciliation/auto-match`) and fee reminders exist without an approved due-policy or proposal-only semantics (9.2, 12.5).
- Provider initiation routes (MTN, Airtel, M-Pesa, Stripe) exist although no provider operation is admitted (9.4).

**OPEN items**
- OPEN (decision id `DECISION::BP-FEE-POLICY-PUBLISH-001`): see above; also `DECISION::BP-FEE-POLICY-DRAFT-001`.
- OPEN (decision id `DECISION::BP-PAYMENT-INITIATE-001`): no provider operation is admitted; every provider fact (custody, signature, canonical bytes, limits, fees, status API, residency) is undecided.
- OPEN (decision id `DECISION::BP-PAYMENT-ALLOCATE-001`): the school's allocation policy, if any.
- OPEN (decision id `DECISION::BP-FINANCE-DUE-POLICY-001`): grace, notice, fairness, partial-value, dispute and appeal rules do not exist; consequences stay disabled.

### Source candidates and spans (from BLUEPRINT_RECONCILIATION.json)

| Candidate | Outcome | Disposition | Carried by |
|---|---|---|---|
| `BP-CAND-0010` | Clients transfer authorized bytes without gaining business-provider access. | ACCEPTED | BP-PAYMENT-RECONCILE-001 (FR-026), BP-PAYMENT-SETTLE-001 (FR-029) |
| `BP-CAND-0057` | Financial lifecycle concepts remain separate exact-money records. | ACCEPTED | BP-FEE-ITEM-001 (FR-014), BP-FEE-POLICY-DRAFT-001 (FR-015), BP-FEE-POLICY-PUBLISH-001 (FR-016), BP-INVOICE-CREDIT-001 (FR-018), BP-INVOICE-ISSUE-001 (FR-019), BP-INVOICE-WAIVER-001 (FR-020), BP-PAYMENT-ALLOCATE-001 (FR-022), BP-PAYMENT-CALLBACK-001 (FR-023), BP-PAYMENT-DISPUTE-001 (FR-024), BP-PAYMENT-INITIATE-001 (FR-025), BP-PAYMENT-RECONCILE-001 (FR-026), BP-PAYMENT-REFUND-001 (FR-027), BP-PAYMENT-REVERSAL-001 (FR-028), BP-PAYMENT-SETTLE-001 (FR-029) |
| `BP-CAND-0058` | Provider settlement remains correlated and conserves allocation/refund headroom. | ACCEPTED | BP-PAYMENT-ALLOCATE-001 (FR-022), BP-PAYMENT-CALLBACK-001 (FR-023), BP-PAYMENT-INITIATE-001 (FR-025), BP-PAYMENT-RECONCILE-001 (FR-026), BP-PAYMENT-REFUND-001 (FR-027) |
| `BP-CAND-0141` | Public callbacks retain provider and release authorization. | ACCEPTED | BP-PAYMENT-CALLBACK-001 (FR-023) |
| `BP-CAND-0202` | Application fees cannot silently decide admission or prove payment. | ACCEPTED | BP-INVOICE-ISSUE-001 (FR-019), BP-PAYMENT-RECONCILE-001 (FR-026) |
| `BP-CAND-0250` | Fee drafting binds exact scope and reviewed applicability. | ACCEPTED | BP-FEE-ITEM-001 (FR-014), BP-FEE-POLICY-DRAFT-001 (FR-015) |
| `BP-CAND-0251` | Fee publication and invoice issuance are distinct authorized transitions. | ACCEPTED | BP-FEE-ITEM-001 (FR-014), BP-FEE-POLICY-PUBLISH-001 (FR-016), BP-INVOICE-ISSUE-001 (FR-019) |
| `BP-CAND-0252` | Invoice cohorts freeze enrollment and fee versions before effect. | ACCEPTED | BP-INVOICE-ISSUE-001 (FR-019) |
| `BP-CAND-0253` | Each invoice line proves unambiguous payer and fee applicability. | ACCEPTED | BP-INVOICE-ISSUE-001 (FR-019) |
| `BP-CAND-0254` | Invoice retries preserve one financial effect across partial batches. | ACCEPTED | BP-INVOICE-ISSUE-001 (FR-019) |
| `BP-CAND-0255` | Invoice documents and delivery derive from committed invoice versions. | ACCEPTED | BP-INVOICE-ISSUE-001 (FR-019) |
| `BP-CAND-0256` | Invoice correction preserves issued history. | ACCEPTED | BP-INVOICE-CREDIT-001 (FR-018) |
| `BP-CAND-0257` | Overdue policy cannot silently deny education or safeguarding. | ACCEPTED | BP-FINANCE-DUE-POLICY-001 (FR-017) |
| `BP-CAND-0259` | Manual settlement cannot double-use references or overallocate value. | ACCEPTED | BP-PAYMENT-ALLOCATE-001 (FR-022) |
| `BP-CAND-0261` | Payment initiation reserves scoped effect and allocation capacity. | ACCEPTED | BP-PAYMENT-ALLOCATE-001 (FR-022), BP-PAYMENT-INITIATE-001 (FR-025) |
| `BP-CAND-0262` | Provider requests bind server-derived financial identity. | ACCEPTED | BP-PAYMENT-INITIATE-001 (FR-025) |
| `BP-CAND-0263` | Provider acceptance and ambiguous timeout cannot fabricate settlement. | ACCEPTED | BP-PAYMENT-INITIATE-001 (FR-025), BP-PAYMENT-RECONCILE-001 (FR-026) |
| `BP-CAND-0264` | Callbacks reconcile authentic exact operation state under reordering. | ACCEPTED | BP-PAYMENT-CALLBACK-001 (FR-023), BP-PAYMENT-RECONCILE-001 (FR-026) |
| `BP-CAND-0265` | Allocation consumes only settled value and available obligation headroom. | ACCEPTED | BP-PAYMENT-ALLOCATE-001 (FR-022) |
| `BP-CAND-0266` | Revocation stops new charges while preserving recovery of initiated effects. | ACCEPTED | BP-PAYMENT-RECONCILE-001 (FR-026) |
| `BP-CAND-0268` | Allocation policy preserves unallocated value and payer direction. | ACCEPTED | BP-PAYMENT-ALLOCATE-001 (FR-022) |
| `BP-CAND-0269` | Each adjustment has distinct authority and conserves remaining value. | ACCEPTED | BP-INVOICE-CREDIT-001 (FR-018), BP-PAYMENT-DISPUTE-001 (FR-024), BP-PAYMENT-REFUND-001 (FR-027), BP-PAYMENT-REVERSAL-001 (FR-028) |
| `BP-CAND-0273` | Aid credits and payments preserve ledger truth and recipient privacy. | ACCEPTED | BP-PAYMENT-INITIATE-001 (FR-025) |
| `BP-CAND-0319` | Offline payment retains only unsubmitted intent without settlement claims. | ACCEPTED | BP-PAYMENT-INITIATE-001 (FR-025), BP-PAYMENT-RECONCILE-001 (FR-026) |
| `BP-CAND-0320` | Unknown external effect survives transport loss until conclusive reconciliation. | ACCEPTED | BP-PAYMENT-RECONCILE-001 (FR-026) |
| `BP-CAND-0344` | Financial evidence identity is independent of user-visible payment ceremonies. | ACCEPTED | BP-PAYMENT-CALLBACK-001 (FR-023), BP-PAYMENT-RECONCILE-001 (FR-026) |
| `BP-CAND-0345` | Payment UX supports privacy, literacy and uncertain outcomes without scoring hardship. | ACCEPTED | BP-PAYMENT-ACCESSIBLE-UX-001 (FR-021) |
| `BP-CAND-0381` | Route portal and PWA business requests through the same-origin opaque-session BFF. | ACCEPTED | BP-INVOICE-ISSUE-001 (FR-019) |
| `BP-CAND-0411` | Bind provider callbacks to exact signature bytes, routing and reconciliation contracts. | ACCEPTED | BP-PAYMENT-CALLBACK-001 (FR-023) |
| `BP-CAND-0412` | Authenticate provider webhooks and durably reconcile before acknowledging receipt. | ACCEPTED | BP-PAYMENT-CALLBACK-001 (FR-023), BP-PAYMENT-RECONCILE-001 (FR-026) |
| `BP-CAND-0449` | Reserve exact payment intent and reconcile authenticated outcomes without treating initiation as settlement. | ACCEPTED | BP-PAYMENT-CALLBACK-001 (FR-023), BP-PAYMENT-INITIATE-001 (FR-025), BP-PAYMENT-RECONCILE-001 (FR-026) |
| `BP-CAND-0450` | Separate refund, payout, recurring, tokenization, prompt and collection capabilities. | ACCEPTED | BP-PAYMENT-INITIATE-001 (FR-025), BP-PAYMENT-RECONCILE-001 (FR-026), BP-PAYMENT-REFUND-001 (FR-027) |
| `BP-CAND-0476` | Separate exact-money policy, obligation, settlement, allocation, adjustment and dispute states. | ACCEPTED | BP-FEE-ITEM-001 (FR-014), BP-INVOICE-ISSUE-001 (FR-019), BP-PAYMENT-ALLOCATE-001 (FR-022), BP-PAYMENT-CALLBACK-001 (FR-023), BP-PAYMENT-DISPUTE-001 (FR-024), BP-PAYMENT-INITIATE-001 (FR-025), BP-PAYMENT-RECONCILE-001 (FR-026), BP-PAYMENT-REFUND-001 (FR-027) |
| `BP-CAND-0477` | Preserve indeterminate external effects for privileged reconciliation after revocation. | ACCEPTED | BP-PAYMENT-RECONCILE-001 (FR-026) |
| `BP-CAND-0710` | Reconcile alumni contributions through exact provider/manual finance contracts and separate communication consent. | ACCEPTED | BP-PAYMENT-ALLOCATE-001 (FR-022), BP-PAYMENT-CALLBACK-001 (FR-023), BP-PAYMENT-INITIATE-001 (FR-025), BP-PAYMENT-RECONCILE-001 (FR-026), BP-PAYMENT-REFUND-001 (FR-027) |

| Span | BLUEPRINT.md location | Classification | Excerpt | Candidate |
|---|---|---|---|---|
| `BP-SPAN-0019` | ## 1.1 Repository and surfaces > ## 1.2 Canonical request and data topology | NORMATIVE | Neither calls Supabase tables, business RPCs, Edge Functions, Realtime or general Storage APIs. A client may transfer only exact authorized bytes through a short-lived one-purpose backend-issued capability, or a backend proxy... | `BP-CAND-0010` |
| `BP-SPAN-0123` | ### NestJS/Prisma service-role path > ### Subject-to-RLS paths | NORMATIVE | Clients do not use RLS as a business API; all business data goes through NestJS. RLS remains independent containment for provider/maintenance paths where it actually applies. | `BP-CAND-0010` |
| `BP-SPAN-0420` | ## 9.3 Manual settlement > ## 9.4 Provider settlement | NORMATIVE | The target prohibits every client from calling Supabase tables/functions for payment data. Browser redirect/UI, USSD/STK prompt and webhook are evidence sources with different trust; none is the sole settlement authority. Static... | `BP-CAND-0010` |
| `BP-SPAN-0603` | # 14. API & Contract Architecture > ## 14.1 One backend boundary, surface-specific credentials | NORMATIVE | - No client calls Supabase PostgREST, business RPCs, Edge Functions, Realtime, table/list Storage APIs or Prisma. The narrow exception is transfer of exact authorized object bytes through a short-lived one-purpose backend-issued... | `BP-CAND-0010` |
| `BP-SPAN-0703` | ## 16.1 Provider registry and release gate > ## 16.2 Supabase identity, database and storage | NORMATIVE | - **Storage:** private object bytes may traverse a backend proxy or exact short-lived one-purpose capability issued after NestJS reservation and authorization. Clients never list buckets, choose paths or use service credentials. | `BP-CAND-0010` |
| `BP-SPAN-0085` | ## 2.6 Assessment, grade and report-card aggregates > ## 2.7 Exact-money finance aggregates | NORMATIVE | Fee policy/version, obligation/invoice, manual/provider settlement, allocation, credit/waiver, refund/reversal/dispute/write-off/correction and report projection are distinct. Every value has currency and immutable provenance. | `BP-CAND-0057` |
| `BP-SPAN-0086` | ## 2.6 Assessment, grade and report-card aggregates > ## 2.7 Exact-money finance aggregates | NORMATIVE | Provider operations bind tenant, merchant/provider account, `catalogue_operation_id`, `intent_id`, server `effect_id`, authenticated provider reference, amount/currency, request/callback/status evidence and indeterminate... | `BP-CAND-0058` |
| `BP-SPAN-0230` | ## 4.6 Authorization Enforcement > ### Protected boundary | NORMATIVE | Public endpoints are individually declared and limited to their public operation; a public settlement webhook still authenticates the provider and binds the callback to the exact tenant/account/operation. A blanket “public” skip... | `BP-CAND-0141` |
| `BP-SPAN-0327` | ## 7.1 Public inquiry and lead candidate > ## 7.2 Admission state machine | NORMATIVE | Any application or registration fee is a separately approved exact-money obligation and settlement state. Nonpayment can affect submission/acceptance only under an approved lawful policy with waiver, hardship, notice, appeal and... | `BP-CAND-0202` |
| `BP-SPAN-0400` | ## 9.1 Exact-money and ledger invariants > ## 9.2 Fee definition, publication and invoicing | NORMATIVE | An authorized finance actor creates a draft versioned fee policy for an exact tenant, leaf school, academic period, learner/cohort applicability, item, amount/currency, due rule and optionality. Sibling, staff-child... | `BP-CAND-0250` |
| `BP-SPAN-0401` | ## 9.1 Exact-money and ledger invariants > ## 9.2 Fee definition, publication and invoicing | NORMATIVE | A distinct authorized publish transition freezes the policy version. Invoicing then uses one idempotent cohort operation: | `BP-CAND-0251` |
| `BP-SPAN-0402` | ## 9.1 Exact-money and ledger invariants > ## 9.2 Fee definition, publication and invoicing | NORMATIVE | 1. Freeze the currently eligible enrollment/cohort and fee-policy versions. | `BP-CAND-0252` |
| `BP-SPAN-0403` | ## 9.1 Exact-money and ledger invariants > ## 9.2 Fee definition, publication and invoicing | NORMATIVE | 2. Resolve each learner/payer obligation and every exact line independently; stale enrollment, duplicate relationship, missing currency or ambiguous applicability fails visibly rather than defaulting. | `BP-CAND-0253` |
| `BP-SPAN-0404` | ## 9.1 Exact-money and ledger invariants > ## 9.2 Fee definition, publication and invoicing | NORMATIVE | 3. Commit invoices/obligations and operation receipt atomically or retain a recoverable per-item/batch state. Restart never duplicates an invoice. | `BP-CAND-0254` |
| `BP-SPAN-0405` | ## 9.1 Exact-money and ledger invariants > ## 9.2 Fee definition, publication and invoicing | NORMATIVE | 4. Render a content-addressed invoice projection from the exact committed version. Delivery is a separate current-relationship communication state and does not make the invoice valid, paid or received. | `BP-CAND-0255` |
| `BP-SPAN-0406` | ## 9.1 Exact-money and ledger invariants > ## 9.2 Fee definition, publication and invoicing | NORMATIVE | 5. A corrected fee or learner state creates a credit/superseding version under policy; it never rewrites a previously issued invoice or payment history. | `BP-CAND-0256` |
| `BP-SPAN-0407` | ## 9.1 Exact-money and ledger invariants > ## 9.2 Fee definition, publication and invoicing | NORMATIVE | Due dates use the school's authoritative timezone/calendar. An overdue label, reminder, restriction or penalty is disabled until the policy defines grace, disputes, partial/indeterminate value, notice, fairness, appeal and... | `BP-CAND-0257` |
| `BP-SPAN-0410` | ## 9.2 Fee definition, publication and invoicing > ## 9.3 Manual settlement | NORMATIVE | Duplicate/reused references, wrong payer/school/currency, over-allocation and concurrent correction fail closed. Cash custody, till/deposit reconciliation, two-person control and physical receipt policy are owner/profile... | `BP-CAND-0259` |
| `BP-SPAN-0413` | ## 9.3 Manual settlement > ## 9.4 Provider settlement | NORMATIVE | 1. NestJS revalidates current payer/resource authority and reserves exact idempotency/allocation/quota headroom before initiation. | `BP-CAND-0261` |
| `BP-SPAN-0414` | ## 9.3 Manual settlement > ## 9.4 Provider settlement | NORMATIVE | 2. The provider request binds the BrightPath operation, tenant, merchant/account, amount and currency. The client cannot choose a callback identity, settlement state or trusted amount. | `BP-CAND-0262` |
| `BP-SPAN-0415` | ## 9.3 Manual settlement > ## 9.4 Provider settlement | NORMATIVE | 3. Provider acceptance is not settlement. A timeout after possible effect is `indeterminate`; it retains reservation and is not blindly repeated. | `BP-CAND-0263` |
| `BP-SPAN-0416` | ## 9.3 Manual settlement > ## 9.4 Provider settlement | NORMATIVE | 4. An authenticated callback is format-strict, replay-safe and uniquely bound to the tenant/account/operation. Callback-before-response, duplicate, reordered, late success and conflicting status reconcile through one state... | `BP-CAND-0264` |
| `BP-SPAN-0417` | ## 9.3 Manual settlement > ## 9.4 Provider settlement | NORMATIVE | 5. Allocation occurs exactly once only from authoritative settled value and cannot exceed either settlement or obligation headroom. | `BP-CAND-0265` |
| `BP-SPAN-0418` | ## 9.3 Manual settlement > ## 9.4 Provider settlement | NORMATIVE | 6. Profile/subscription/role revocation prevents new effects, but the minimum privileged reconciliation, containment, refund/correction and audit path for an already initiated effect remains executable until its outcome is known. | `BP-CAND-0266` |
| `BP-SPAN-0422` | ## 9.4 Provider settlement > ## 9.5 Allocation, adjustment and refund | NORMATIVE | Automatic allocation is off unless an approved policy defines priority, payer direction, currency compatibility, partial amounts, credits, disputes, concurrency and correction. “Oldest first” is not a universal default.... | `BP-CAND-0268` |
| `BP-SPAN-0423` | ## 9.4 Provider settlement > ## 9.5 Allocation, adjustment and refund | NORMATIVE | Refund, reversal, chargeback/dispute, waiver/credit, write-off and correction are distinct transitions under `BP-FIN-ADJUSTMENT-001`: - the source settlement/obligation and remaining exact headroom are locked or atomically... | `BP-CAND-0269` |
| `BP-SPAN-0428` | ## 9.5 Allocation, adjustment and refund > ## 9.6 Financial aid candidate | NORMATIVE | An award never edits an invoice balance or pretends to be a payment. A fee waiver/credit is an exact ledger transition; direct value transfer follows the provider settlement contract. Sponsors do not automatically see learner... | `BP-CAND-0273` |
| `BP-SPAN-0493` | ## 11.3 Pull and outbound operation contract > ## 11.4 Conflict and reconciliation semantics | NORMATIVE | - Payment mode may retain an unsubmitted draft or explicit intent only. It may never represent provider settlement as captured, failed or safely retryable until online reconciliation is conclusive. | `BP-CAND-0319` |
| `BP-SPAN-0505` | ## 11.4 Conflict and reconciliation semantics > ## 11.5 Per-journey activation contract | NORMATIVE | \| Payment \| Minimum unsubmitted draft fields \| Retain a draft/intent without provider status \| Initiation, settlement and reconciliation \| Unknown effect stays indeterminate and cannot be charged again \| | `BP-CAND-0319` |
| `BP-SPAN-0494` | ## 11.3 Pull and outbound operation contract > ## 11.4 Conflict and reconciliation semantics | NORMATIVE | Timeout, connection loss, malformed intermediary response and a crash after a possibly completed effect remain indeterminate until an idempotent status or reconciliation check proves the outcome. | `BP-CAND-0320` |
| `BP-SPAN-0540` | ## 12.4 Constrained-device and connectivity envelope > ## 12.5 Payments and financial inclusion | NORMATIVE | The finance state machine in Chapter 9 is canonical. Manual cash/bank evidence never impersonates provider success; automated reference matching is a proposal requiring authorized review unless the provider contract supplies... | `BP-CAND-0344` |
| `BP-SPAN-0541` | ## 12.4 Constrained-device and connectivity envelope > ## 12.5 Payments and financial inclusion | NORMATIVE | Payer UX supports low literacy, accessible alternatives, shared-device privacy, transparent exact fees/currency and an indeterminate/reconciliation state. Financial hardship, channel access or prior payment timing is not a risk... | `BP-CAND-0345` |
| `BP-SPAN-0600` | # 14. API & Contract Architecture > ## 14.1 One backend boundary, surface-specific credentials | NORMATIVE | All business-data operations go through versioned NestJS routes on Vercel: - Portal/PWA's target calls the same-origin ADR-005 BFF using the opaque host- only cookie, session-bound CSRF proof, Origin/Fetch-Metadata controls and... | `BP-CAND-0381` |
| `BP-SPAN-0642` | ## 14.9 Durable events and notifications > ## 14.10 Providers and webhooks | NORMATIVE | Each provider operation has an accepted contract for canonical request/signature bytes, algorithm/key rotation, timestamp/nonce/replay window, payload bounds, tenant/account routing, idempotency, status/reconciliation... | `BP-CAND-0411` |
| `BP-SPAN-0643` | ## 14.9 Durable events and notifications > ## 14.10 Providers and webhooks | NORMATIVE | A webhook may be unauthenticated by a BrightPath user while still requiring strong provider authentication. Public route metadata never bypasses that contract. The handler durably records/reconciles the provider event before... | `BP-CAND-0412` |
| `BP-SPAN-0708` | ## 16.2 Supabase identity, database and storage > ## 16.3 Payment providers | NORMATIVE | Each initiation reserves exact idempotency/allocation headroom and binds tenant, merchant/account, operation, amount and currency. Client prompts/redirects are not settlement. Authenticated callbacks and status reconciliation... | `BP-CAND-0449` |
| `BP-SPAN-0709` | ## 16.2 Supabase identity, database and storage > ## 16.3 Payment providers | NORMATIVE | Refund, payout, recurring mandate, card tokenization, mobile prompt and inbound collection are different operations; proving one never proves another. Raw card or provider credentials never enter BrightPath clients/logs/stores. | `BP-CAND-0450` |
| `BP-SPAN-0749` | ## 17.5 Grades and report cards > ## 17.6 Finance and provider effects | NORMATIVE | Fee policy publication, invoice/obligation, settlement, allocation, adjustment, refund/dispute and report are separate exact-money state machines in Chapter 9. A client action/provider request is not settlement; balance/status is... | `BP-CAND-0476` |
| `BP-SPAN-0750` | ## 17.5 Grades and report cards > ## 17.6 Finance and provider effects | NORMATIVE | Timeout after possible effect is indeterminate and non-repeatable until reconciled. Profile/subscription/role revocation stops new effects while allowing the minimum privileged reconciliation/containment/correction of one already... | `BP-CAND-0477` |
| `BP-SPAN-1215` | ### Alumni Onboarding Workflow > ### Contribution Workflow | NORMATIVE | 1. The authorized contributor selects a versioned purpose and exact currency/ amount under the enabled provider or manual-settlement capability 2. NestJS creates an idempotent contribution intent bound to the configured... | `BP-CAND-0710` |

### Requirement decisions (from BLUEPRINT_REQUIREMENT_DECISIONS.json)

| Requirement | Decision id | Disposition | Register parent | Source refs | Candidates |
|---|---|---|---|---|---|
| `BP-FEE-ITEM-001` | `DECISION::BP-FEE-ITEM-001` | APPROVED_REQUIREMENT | BP-FIN-FEES-001 | BLUEPRINT.md§9 | BP-CAND-0057, BP-CAND-0250, BP-CAND-0251, BP-CAND-0476 |
| `BP-FEE-POLICY-DRAFT-001` | `DECISION::BP-FEE-POLICY-DRAFT-001` | APPROVED_REQUIREMENT | NONE | BLUEPRINT.md§2\|BLUEPRINT.md#BP-CAND-0057 | BP-CAND-0057, BP-CAND-0250 |
| `BP-FEE-POLICY-PUBLISH-001` | `DECISION::BP-FEE-POLICY-PUBLISH-001` | APPROVED_REQUIREMENT | NONE | BLUEPRINT.md§2\|BLUEPRINT.md#BP-CAND-0057 | BP-CAND-0057, BP-CAND-0251 |
| `BP-FINANCE-DUE-POLICY-001` | `DECISION::BP-FINANCE-DUE-POLICY-001` | APPROVED_REQUIREMENT | NONE | BLUEPRINT.md§9\|BLUEPRINT.md#BP-CAND-0257 | BP-CAND-0257 |
| `BP-INVOICE-CREDIT-001` | `DECISION::BP-INVOICE-CREDIT-001` | APPROVED_REQUIREMENT | BP-FIN-FEES-001 | BLUEPRINT.md§9 | BP-CAND-0057, BP-CAND-0256, BP-CAND-0269 |
| `BP-INVOICE-ISSUE-001` | `DECISION::BP-INVOICE-ISSUE-001` | APPROVED_REQUIREMENT | BP-FIN-FEES-001 | BLUEPRINT.md§9 | BP-CAND-0057, BP-CAND-0202, BP-CAND-0251, BP-CAND-0252, BP-CAND-0253, BP-CAND-0254, BP-CAND-0255, BP-CAND-0381, BP-CAND-0476 |
| `BP-INVOICE-WAIVER-001` | `DECISION::BP-INVOICE-WAIVER-001` | APPROVED_REQUIREMENT | NONE | BLUEPRINT.md§2\|BLUEPRINT.md#BP-CAND-0057 | BP-CAND-0057 |
| `BP-PAYMENT-ACCESSIBLE-UX-001` | `DECISION::BP-PAYMENT-ACCESSIBLE-UX-001` | APPROVED_REQUIREMENT | NONE | BLUEPRINT.md§12\|BLUEPRINT.md#BP-CAND-0345 | BP-CAND-0345 |
| `BP-PAYMENT-ALLOCATE-001` | `DECISION::BP-PAYMENT-ALLOCATE-001` | APPROVED_REQUIREMENT | BP-FIN-PROVIDER-SETTLEMENT-001 | BLUEPRINT.md§9 | BP-CAND-0057, BP-CAND-0058, BP-CAND-0259, BP-CAND-0261, BP-CAND-0265, BP-CAND-0268, BP-CAND-0476, BP-CAND-0710 |
| `BP-PAYMENT-CALLBACK-001` | `DECISION::BP-PAYMENT-CALLBACK-001` | APPROVED_REQUIREMENT | BP-FIN-PROVIDER-SETTLEMENT-001 | BLUEPRINT.md§9 | BP-CAND-0057, BP-CAND-0058, BP-CAND-0141, BP-CAND-0264, BP-CAND-0344, BP-CAND-0411, BP-CAND-0412, BP-CAND-0449, BP-CAND-0476, BP-CAND-0710 |
| `BP-PAYMENT-DISPUTE-001` | `DECISION::BP-PAYMENT-DISPUTE-001` | APPROVED_REQUIREMENT | BP-FIN-ADJUSTMENT-001 | BLUEPRINT.md§9 | BP-CAND-0057, BP-CAND-0269, BP-CAND-0476 |
| `BP-PAYMENT-INITIATE-001` | `DECISION::BP-PAYMENT-INITIATE-001` | APPROVED_REQUIREMENT | BP-FIN-PROVIDER-SETTLEMENT-001 | BLUEPRINT.md§9 | BP-CAND-0057, BP-CAND-0058, BP-CAND-0261, BP-CAND-0262, BP-CAND-0263, BP-CAND-0273, BP-CAND-0319, BP-CAND-0449, BP-CAND-0450, BP-CAND-0476, BP-CAND-0710 |
| `BP-PAYMENT-RECONCILE-001` | `DECISION::BP-PAYMENT-RECONCILE-001` | APPROVED_REQUIREMENT | BP-FIN-PROVIDER-SETTLEMENT-001 | BLUEPRINT.md§9 | BP-CAND-0010, BP-CAND-0057, BP-CAND-0058, BP-CAND-0202, BP-CAND-0263, BP-CAND-0264, BP-CAND-0266, BP-CAND-0319, BP-CAND-0320, BP-CAND-0344, BP-CAND-0412, BP-CAND-0449, BP-CAND-0450, BP-CAND-0476, BP-CAND-0477, BP-CAND-0710 |
| `BP-PAYMENT-REFUND-001` | `DECISION::BP-PAYMENT-REFUND-001` | APPROVED_REQUIREMENT | BP-FIN-ADJUSTMENT-001 | BLUEPRINT.md§9 | BP-CAND-0057, BP-CAND-0058, BP-CAND-0269, BP-CAND-0450, BP-CAND-0476, BP-CAND-0710 |
| `BP-PAYMENT-REVERSAL-001` | `DECISION::BP-PAYMENT-REVERSAL-001` | APPROVED_REQUIREMENT | BP-FIN-ADJUSTMENT-001 | BLUEPRINT.md§9 | BP-CAND-0057, BP-CAND-0269 |
| `BP-PAYMENT-SETTLE-001` | `DECISION::BP-PAYMENT-SETTLE-001` | APPROVED_REQUIREMENT | NONE | BLUEPRINT.md§2\|BLUEPRINT.md#BP-CAND-0057 | BP-CAND-0010, BP-CAND-0057 |

Every decision above carries `implementation_approval: false`, `activation_approval: false` and `canonical_blueprint_admission: false`; none selects a policy value, provider, threshold or profile. Draft status of this file follows from that.

---

## Acceptance Criteria (Gherkin)

### US-19.1 — Define fee items and drafts under an exact scope

#### Scenario: Stale version, wrong school/cohort/currency, overlapping applicability (BP-FEE-ITEM-AC-001)
*   **Given** a finance preparer at leaf S1, a sibling leaf S2 with a different currency, and an academic period with a defined cohort
*   **And** the operation or boundary of `BP-FEE-ITEM-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: create/supersede one fee item with exact currency, applicability and due rule
*   **Then** stale version, wrong school/cohort/currency, overlapping applicability and in-use change preserve prior interpretation and cannot mutate issued obligations

#### Scenario: Create two sibling-school policies with differing currency and discount eligibility: draft creation cannot charge a (BP-BLUEPRINT-0250-R01-AC-001)
*   **Given** a finance preparer at leaf S1, a sibling leaf S2 with a different currency, and an academic period with a defined cohort
*   **And** the case under test is: Create two sibling-school policies with differing currency and discount eligibility
*   **And** the operation or boundary of `BP-FEE-ITEM-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: create/supersede one fee item with exact currency, applicability and due rule
*   **Then** create two sibling-school policies with differing currency and discount eligibility: draft creation cannot charge a learner outside the frozen school/cohort rules or silently apply a staff-child discount

#### Scenario: A draft fee cannot issue an invoice (BP-BLUEPRINT-0251-R01-AC-001)
*   **Given** a finance preparer at leaf S1, a sibling leaf S2 with a different currency, and an academic period with a defined cohort
*   **And** the operation or boundary of `BP-FEE-ITEM-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: create/supersede one fee item with exact currency, applicability and due rule
*   **Then** A draft fee cannot issue an invoice
*   **And** concurrent publish attempts freeze one exact policy version and issuance references that version without republishing it

#### Scenario: A draft with ambiguous cohort, currency, due rule or discount precedence cannot publish or issue obligations (BP-FEE-POLICY-DRAFT-AC-001)
*   **Given** a finance preparer at leaf S1, a sibling leaf S2 with a different currency, and an academic period with a defined cohort
*   **And** the operation or boundary of `BP-FEE-POLICY-DRAFT-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: create or supersede one scoped versioned fee-policy draft separately from individual fee items
*   **Then** A draft with ambiguous cohort, currency, due rule or discount precedence cannot publish or issue obligations
*   **And** editing the draft preserves prior published fee interpretation

---

### US-19.2 — Publish one immutable fee-policy version independently of invoicing

#### Scenario: Concurrent publication freezes one exact version (BP-FEE-POLICY-PUBLISH-AC-001)
*   **Given** a complete draft policy, a preparer with draft-edit authority and a distinct approver
*   **And** the operation or boundary of `BP-FEE-POLICY-PUBLISH-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: publish one authorized immutable fee-policy version independently of invoicing
*   **Then** concurrent publication freezes one exact version
*   **And** unpaid invoices and old policy versions are unchanged, and a caller holding draft-edit authority alone cannot publish

---

### US-19.3 — Issue a learner and payer obligation cohort exactly once

#### Scenario: Concurrency, replay, changed membership/rule, partial batch and lost response yield one exact obligation per operation (BP-INVOICE-ISSUE-AC-001)
*   **Given** a published fee version, a frozen cohort of 50 learners with one stale enrolment and one duplicate payer linkage
*   **And** the operation or boundary of `BP-INVOICE-ISSUE-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: issue one idempotent learner/payer obligation cohort from an approved fee version
*   **Then** concurrency, replay, changed membership/rule, partial batch and lost response yield one exact obligation per operation with no orphan/unallocated amount

#### Scenario: A client redirect/prompt or ambiguous payment cannot mark fee settled or auto-reject application (BP-BLUEPRINT-0202-R01-AC-001)
*   **Given** a published fee version, a frozen cohort of 50 learners with one stale enrolment and one duplicate payer linkage
*   **And** the operation or boundary of `BP-INVOICE-ISSUE-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: issue one idempotent learner/payer obligation cohort from an approved fee version
*   **Then** A client redirect/prompt or ambiguous payment cannot mark fee settled or auto-reject application
*   **And** any nonpayment effect must preserve approved waiver/hardship/notice/appeal paths

#### Scenario: A draft fee cannot issue an invoice (BP-BLUEPRINT-0251-R02-AC-001)
*   **Given** a published fee version, a frozen cohort of 50 learners with one stale enrolment and one duplicate payer linkage
*   **And** the operation or boundary of `BP-INVOICE-ISSUE-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: issue one idempotent learner/payer obligation cohort from an approved fee version
*   **Then** A draft fee cannot issue an invoice
*   **And** concurrent publish attempts freeze one exact policy version and issuance references that version without republishing it

#### Scenario: Change enrollment after cohort capture: existing batch preserves its cohort (BP-BLUEPRINT-0252-R01-AC-001)
*   **Given** a published fee version, a frozen cohort of 50 learners with one stale enrolment and one duplicate payer linkage
*   **And** the case under test is: Change enrollment after cohort capture
*   **And** the operation or boundary of `BP-INVOICE-ISSUE-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: issue one idempotent learner/payer obligation cohort from an approved fee version
*   **Then** change enrollment after cohort capture: existing batch preserves its cohort and version while a new batch sees the change
*   **And** retry cannot silently recapture a different cohort

#### Scenario: Missing currency, duplicate payer linkage and stale enrollment each produce a visible per-item refusal (BP-BLUEPRINT-0253-R01-AC-001)
*   **Given** a published fee version, a frozen cohort of 50 learners with one stale enrolment and one duplicate payer linkage
*   **And** the operation or boundary of `BP-INVOICE-ISSUE-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: issue one idempotent learner/payer obligation cohort from an approved fee version
*   **Then** missing currency, duplicate payer linkage and stale enrollment each produce a visible per-item refusal
*   **And** no zero amount, first relationship or all-students default is substituted

#### Scenario: Kill the worker after one invoice commits but before acknowledgement (BP-BLUEPRINT-0254-R01-AC-001)
*   **Given** a published fee version, a frozen cohort of 50 learners with one stale enrolment and one duplicate payer linkage
*   **And** the operation or boundary of `BP-INVOICE-ISSUE-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: issue one idempotent learner/payer obligation cohort from an approved fee version
*   **Then** kill the worker after one invoice commits but before acknowledgement
*   **And** resumption yields one invoice and receipt per cohort item and exposes remaining unfinished items

#### Scenario: A document names its exact committed invoice version (BP-BLUEPRINT-0255-R01-AC-001)
*   **Given** a published fee version, a frozen cohort of 50 learners with one stale enrolment and one duplicate payer linkage
*   **And** the operation or boundary of `BP-INVOICE-ISSUE-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: issue one idempotent learner/payer obligation cohort from an approved fee version
*   **Then** A document names its exact committed invoice version
*   **And** failed delivery neither invalidates the invoice nor marks it received or paid

#### Scenario: Create an invoice and provider initiation without settled funds (BP-BLUEPRINT-0476-R01-AC-001)
*   **Given** a published fee version, a frozen cohort of 50 learners with one stale enrolment and one duplicate payer linkage
*   **And** the operation or boundary of `BP-INVOICE-ISSUE-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: issue one idempotent learner/payer obligation cohort from an approved fee version
*   **Then** create an invoice and provider initiation without settled funds
*   **And** balance and receipt cannot represent settlement until the distinct authenticated ledger transition occurs

---

### US-19.4 — Allocate settled value exactly and visibly

#### Scenario: Concurrent/partial allocation, wrong learner/payer/currency, excess amount and correction conserve total captured (BP-PAYMENT-ALLOCATE-AC-001)
*   **Given** a settled amount, two competing obligations in one currency and no automatic allocation policy
*   **And** the operation or boundary of `BP-PAYMENT-ALLOCATE-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: allocate one conclusively captured/manual settlement across eligible obligations
*   **Then** concurrent/partial allocation, wrong learner/payer/currency, excess amount and correction conserve total captured and unallocated headroom

#### Scenario: Race refund/allocation with a late authenticated callback: conserve captured amount by account/currency (BP-BLUEPRINT-0058-R04-AC-001)
*   **Given** a settled amount, two competing obligations in one currency and no automatic allocation policy
*   **And** the case under test is: Race refund/allocation with a late authenticated callback
*   **And** the operation or boundary of `BP-PAYMENT-ALLOCATE-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: allocate one conclusively captured/manual settlement across eligible obligations
*   **Then** race refund/allocation with a late authenticated callback: conserve captured amount by account/currency and keep ambiguous outcomes reserved until reconciliation

#### Scenario: Two concurrent submissions reuse the same bank reference and two corrections compete for remaining value: at most one (BP-BLUEPRINT-0259-R02-AC-001)
*   **Given** a settled amount, two competing obligations in one currency and no automatic allocation policy
*   **And** the case under test is: Two concurrent submissions reuse the same bank reference and two corrections compete for remaining value
*   **And** the operation or boundary of `BP-PAYMENT-ALLOCATE-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: allocate one conclusively captured/manual settlement across eligible obligations
*   **Then** two concurrent submissions reuse the same bank reference and two corrections compete for remaining value: at most one valid effect occurs and the printed receipt cannot establish settlement

#### Scenario: Concurrent initiation against the same obligation cannot reserve more headroom than available (BP-BLUEPRINT-0261-R02-AC-001)
*   **Given** a settled amount, two competing obligations in one currency and no automatic allocation policy
*   **And** the operation or boundary of `BP-PAYMENT-ALLOCATE-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: allocate one conclusively captured/manual settlement across eligible obligations
*   **Then** concurrent initiation against the same obligation cannot reserve more headroom than available
*   **And** revoked payer or school authority is refused before provider contact. Two concurrent payment initiations competing for the last approved provider-operation quota reserve at most the available quota before any provider call. Missing, expired or exhausted quota authority refuses a new initiation while preserving reconciliation of already-possible effects

#### Scenario: Concurrent allocations racing on settlement and obligation both conserve exact value (BP-BLUEPRINT-0265-R01-AC-001)
*   **Given** a settled amount, two competing obligations in one currency and no automatic allocation policy
*   **And** the operation or boundary of `BP-PAYMENT-ALLOCATE-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: allocate one conclusively captured/manual settlement across eligible obligations
*   **Then** concurrent allocations racing on settlement and obligation both conserve exact value
*   **And** accepted or indeterminate funds allocate nothing and duplicate replay returns the prior allocation

#### Scenario: Without an approved allocation policy, settled value stays visibly unallocated (BP-BLUEPRINT-0268-R01-AC-001)
*   **Given** a settled amount, two competing obligations in one currency and no automatic allocation policy
*   **And** the operation or boundary of `BP-PAYMENT-ALLOCATE-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: allocate one conclusively captured/manual settlement across eligible obligations
*   **Then** without an approved allocation policy, settled value stays visibly unallocated
*   **And** with one, competing obligations follow documented priority and currency compatibility rather than an implicit oldest-first rule

#### Scenario: Create an invoice and provider initiation without settled funds (BP-BLUEPRINT-0476-R03-AC-001)
*   **Given** a settled amount, two competing obligations in one currency and no automatic allocation policy
*   **And** the operation or boundary of `BP-PAYMENT-ALLOCATE-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: allocate one conclusively captured/manual settlement across eligible obligations
*   **Then** create an invoice and provider initiation without settled funds
*   **And** balance and receipt cannot represent settlement until the distinct authenticated ledger transition occurs

---

### US-19.5 — Apply credits and waivers without impersonating payment

#### Scenario: Excess/cross-currency/cross-payer credit, concurrent allocation, reversal (BP-INVOICE-CREDIT-AC-001)
*   **Given** an obligation with remaining headroom and two authorized adjusters acting at once
*   **And** the operation or boundary of `BP-INVOICE-CREDIT-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: apply one authorized exact credit to eligible obligations
*   **Then** excess/cross-currency/cross-payer credit, concurrent allocation, reversal and replay preserve one remaining headroom and provenance

#### Scenario: Correct a fee after an invoice is issued and partly settled: issue a linked credit/superseding fact (BP-BLUEPRINT-0256-R01-AC-001)
*   **Given** an obligation with remaining headroom and two authorized adjusters acting at once
*   **And** the case under test is: Correct a fee after an invoice is issued and partly settled
*   **And** the operation or boundary of `BP-INVOICE-CREDIT-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: apply one authorized exact credit to eligible obligations
*   **Then** correct a fee after an invoice is issued and partly settled: issue a linked credit/superseding fact without modifying the old invoice or payment record

#### Scenario: Race refund, credit and reversal on one settled source: no transition exceeds remaining headroom (BP-BLUEPRINT-0269-R04-AC-001)
*   **Given** an obligation with remaining headroom and two authorized adjusters acting at once
*   **And** the case under test is: Race refund, credit and reversal on one settled source
*   **And** the operation or boundary of `BP-INVOICE-CREDIT-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: apply one authorized exact credit to eligible obligations
*   **Then** race refund, credit and reversal on one settled source: no transition exceeds remaining headroom
*   **And** provider refund timeout stays indeterminate and original receipts remain attributable

#### Scenario: A waiver cannot impersonate cash/provider settlement or reuse credit/refund authority (BP-INVOICE-WAIVER-AC-001)
*   **Given** an obligation with remaining headroom and two authorized adjusters acting at once
*   **And** the operation or boundary of `BP-INVOICE-WAIVER-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: apply one authorized exact waiver under its own policy, reason and remaining obligation headroom
*   **Then** A waiver cannot impersonate cash/provider settlement or reuse credit/refund authority
*   **And** racing waivers and credits conserve exact outstanding value and preserve the original obligation

---

### US-19.6 — Initiate a provider payment exactly zero-or-once

#### Scenario: One intent_id and its idempotency_key binding, exact amount/currency, actor/payer/tenant/resource scope (BP-PAYMENT-INITIATE-AC-001)
*   **Given** a named provider operation admitted for the tenant, a payer with delegated authority, and an obligation with headroom
*   **And** the operation or boundary of `BP-PAYMENT-INITIATE-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: reserve/initiate one payment intent against one named provider `catalogue_operation_id`/account with declared `ZERO_OR_ONE` charge-effect cardinality
*   **Then** one `intent_id` and its `idempotency_key` binding, exact amount/currency, actor/payer/tenant/resource scope and semantic digest, provider account, stale obligation, distinct retry `request_id` values, timeout and lost response reproduce the same zero-or-one server-issued `effect_id` and cannot create another charge or label settlement

#### Scenario: Race refund/allocation with a late authenticated callback: conserve captured amount by account/currency (BP-BLUEPRINT-0058-R01-AC-001)
*   **Given** a named provider operation admitted for the tenant, a payer with delegated authority, and an obligation with headroom
*   **And** the case under test is: Race refund/allocation with a late authenticated callback
*   **And** the operation or boundary of `BP-PAYMENT-INITIATE-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: reserve/initiate one payment intent against one named provider `catalogue_operation_id`/account with declared `ZERO_OR_ONE` charge-effect cardinality
*   **Then** race refund/allocation with a late authenticated callback: conserve captured amount by account/currency and keep ambiguous outcomes reserved until reconciliation

#### Scenario: Concurrent initiation against the same obligation cannot reserve more headroom than available (BP-BLUEPRINT-0261-R01-AC-001)
*   **Given** a named provider operation admitted for the tenant, a payer with delegated authority, and an obligation with headroom
*   **And** the operation or boundary of `BP-PAYMENT-INITIATE-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: reserve/initiate one payment intent against one named provider `catalogue_operation_id`/account with declared `ZERO_OR_ONE` charge-effect cardinality
*   **Then** concurrent initiation against the same obligation cannot reserve more headroom than available
*   **And** revoked payer or school authority is refused before provider contact. Two concurrent payment initiations competing for the last approved provider-operation quota reserve at most the available quota before any provider call. Missing, expired or exhausted quota authority refuses a new initiation while preserving reconciliation of already-possible effects

#### Scenario: Changing client amount, callback identity, merchant or currency cannot alter the authorized request (BP-BLUEPRINT-0262-R01-AC-001)
*   **Given** a named provider operation admitted for the tenant, a payer with delegated authority, and an obligation with headroom
*   **And** the operation or boundary of `BP-PAYMENT-INITIATE-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: reserve/initiate one payment intent against one named provider `catalogue_operation_id`/account with declared `ZERO_OR_ONE` charge-effect cardinality
*   **Then** changing client amount, callback identity, merchant or currency cannot alter the authorized request
*   **And** the request retains BrightPath intent and exact account binding

#### Scenario: Drop the initiation response after the provider accepts it: the operation remains indeterminate with reservation (BP-BLUEPRINT-0263-R01-AC-001)
*   **Given** a named provider operation admitted for the tenant, a payer with delegated authority, and an obligation with headroom
*   **And** the case under test is: Drop the initiation response after the provider accepts it
*   **And** the operation or boundary of `BP-PAYMENT-INITIATE-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: reserve/initiate one payment intent against one named provider `catalogue_operation_id`/account with declared `ZERO_OR_ONE` charge-effect cardinality
*   **Then** drop the initiation response after the provider accepts it: the operation remains indeterminate with reservation retained and no second charge until authoritative reconciliation

#### Scenario: An award creates neither payment success nor a mutable invoice balance (BP-BLUEPRINT-0273-R02-AC-001)
*   **Given** a named provider operation admitted for the tenant, a payer with delegated authority, and an obligation with headroom
*   **And** the operation or boundary of `BP-PAYMENT-INITIATE-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: reserve/initiate one payment intent against one named provider `catalogue_operation_id`/account with declared `ZERO_OR_ONE` charge-effect cardinality
*   **Then** an award creates neither payment success nor a mutable invoice balance
*   **And** A credit is a distinct exact ledger fact and a sponsor cannot read family or academic details by funding it

#### Scenario: An offline draft cannot initiate a charge or display settled/failed provider status (BP-BLUEPRINT-0319-R01-AC-001)
*   **Given** a named provider operation admitted for the tenant, a payer with delegated authority, and an obligation with headroom
*   **And** the operation or boundary of `BP-PAYMENT-INITIATE-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: reserve/initiate one payment intent against one named provider `catalogue_operation_id`/account with declared `ZERO_OR_ONE` charge-effect cardinality
*   **Then** an offline draft cannot initiate a charge or display settled/failed provider status
*   **And** lost initiation response after reconnect remains indeterminate and never invites another charge

#### Scenario: Deliver an authentic successful callback before initiation response and again after timeout/revocation (BP-BLUEPRINT-0449-R01-AC-001)
*   **Given** a named provider operation admitted for the tenant, a payer with delegated authority, and an obligation with headroom
*   **And** the operation or boundary of `BP-PAYMENT-INITIATE-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: reserve/initiate one payment intent against one named provider `catalogue_operation_id`/account with declared `ZERO_OR_ONE` charge-effect cardinality
*   **Then** deliver an authentic successful callback before initiation response and again after timeout/revocation
*   **And** settle the original reserved intent once and keep account/currency binding

#### Scenario: Create an invoice and provider initiation without settled funds (BP-BLUEPRINT-0476-R02-AC-001)
*   **Given** a named provider operation admitted for the tenant, a payer with delegated authority, and an obligation with headroom
*   **And** the operation or boundary of `BP-PAYMENT-INITIATE-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: reserve/initiate one payment intent against one named provider `catalogue_operation_id`/account with declared `ZERO_OR_ONE` charge-effect cardinality
*   **Then** create an invoice and provider initiation without settled funds
*   **And** balance and receipt cannot represent settlement until the distinct authenticated ledger transition occurs

#### Scenario: Lose provider response for a contribution, then retry and send a manual receipt (BP-BLUEPRINT-0710-R01-AC-001)
*   **Given** a named provider operation admitted for the tenant, a payer with delegated authority, and an obligation with headroom
*   **And** the operation or boundary of `BP-PAYMENT-INITIATE-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: reserve/initiate one payment intent against one named provider `catalogue_operation_id`/account with declared `ZERO_OR_ONE` charge-effect cardinality
*   **Then** lose provider response for a contribution, then retry and send a manual receipt
*   **And** the original authentic settlement identity remains authoritative with no duplicate charge

#### Scenario: Seed raw card-data and provider-credential canaries across every BrightPath web/native client, log, queue (BP-BLUEPRINT-0450-FRESH010-AC-001)
*   **Given** a named provider operation admitted for the tenant, a payer with delegated authority, and an obligation with headroom
*   **And** the operation or boundary of `BP-PAYMENT-INITIATE-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: reserve/initiate one payment intent against one named provider `catalogue_operation_id`/account with declared `ZERO_OR_ONE` charge-effect cardinality
*   **Then** seed raw card-data and provider-credential canaries across every BrightPath web/native client, log, queue, telemetry stream and store. None captures or retains those values. An independently approved provider handoff uses only its exact minimum transient capability
*   **And** that capability is never raw card data or a provider secret, and no client/store exception is implied

---

### US-19.7 — Accept authenticated provider callbacks as evidence and recognize settlement

#### Scenario: Wrong merchant/environment/tenant, forged/replayed/late/out-of-order callback, reused provider ID (BP-PAYMENT-CALLBACK-AC-001)
*   **Given** a reserved payment intent, an authentic callback, and variants with changed bytes, merchant or tenant
*   **And** the operation or boundary of `BP-PAYMENT-CALLBACK-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: accept one cryptographically authenticated provider callback as provider evidence
*   **Then** wrong merchant/environment/tenant, forged/replayed/late/out-of-order callback, reused provider ID and callback-before-initiation cannot misattribute or duplicate value

#### Scenario: Race refund/allocation with a late authenticated callback: conserve captured amount by account/currency (BP-BLUEPRINT-0058-R02-AC-001)
*   **Given** a reserved payment intent, an authentic callback, and variants with changed bytes, merchant or tenant
*   **And** the case under test is: Race refund/allocation with a late authenticated callback
*   **And** the operation or boundary of `BP-PAYMENT-CALLBACK-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: accept one cryptographically authenticated provider callback as provider evidence
*   **Then** race refund/allocation with a late authenticated callback: conserve captured amount by account/currency and keep ambiguous outcomes reserved until reconciliation

#### Scenario: Mark a webhook public and submit forged/replayed wrong-merchant callback: provider authentication (BP-BLUEPRINT-0141-R01-AC-001)
*   **Given** a reserved payment intent, an authentic callback, and variants with changed bytes, merchant or tenant
*   **And** the case under test is: Mark a webhook public and submit forged/replayed wrong-merchant callback
*   **And** the operation or boundary of `BP-PAYMENT-CALLBACK-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: accept one cryptographically authenticated provider callback as provider evidence
*   **Then** mark a webhook public and submit forged/replayed wrong-merchant callback: provider authentication, tenant correlation and idempotency still deny it

#### Scenario: Exercise callback-before-response, duplicate, reordered, late-success and conflicting-status callbacks (BP-BLUEPRINT-0264-R01-AC-001)
*   **Given** a reserved payment intent, an authentic callback, and variants with changed bytes, merchant or tenant
*   **And** the operation or boundary of `BP-PAYMENT-CALLBACK-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: accept one cryptographically authenticated provider callback as provider evidence
*   **Then** exercise callback-before-response, duplicate, reordered, late-success and conflicting-status callbacks
*   **And** forged canonical bytes or tenant/account mismatch never alter money

#### Scenario: An SMS, STK/USSD screen or browser redirect cannot mark settlement (BP-BLUEPRINT-0344-R02-AC-001)
*   **Given** a reserved payment intent, an authentic callback, and variants with changed bytes, merchant or tenant
*   **And** the operation or boundary of `BP-PAYMENT-CALLBACK-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: accept one cryptographically authenticated provider callback as provider evidence
*   **Then** an SMS, STK/USSD screen or browser redirect cannot mark settlement
*   **And** ambiguous bank matching remains a proposal unless exact authoritative account/intent/reference binding is proved

#### Scenario: Change raw callback bytes, account routing, timestamp or nonce while retaining the signature (BP-BLUEPRINT-0411-AC-001)
*   **Given** a reserved payment intent, an authentic callback, and variants with changed bytes, merchant or tenant
*   **And** the operation or boundary of `BP-PAYMENT-CALLBACK-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: accept one cryptographically authenticated provider callback as provider evidence
*   **Then** change raw callback bytes, account routing, timestamp or nonce while retaining the signature
*   **And** reject without changing the correlated financial state

#### Scenario: Crash after callback receipt but before durable reconciliation/acknowledgement (BP-BLUEPRINT-0412-R01-AC-001)
*   **Given** a reserved payment intent, an authentic callback, and variants with changed bytes, merchant or tenant
*   **And** the operation or boundary of `BP-PAYMENT-CALLBACK-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: accept one cryptographically authenticated provider callback as provider evidence
*   **Then** crash after callback receipt but before durable reconciliation/acknowledgement
*   **And** provider retry resolves the same recorded event without a duplicate effect

#### Scenario: Deliver an authentic successful callback before initiation response and again after timeout/revocation (BP-BLUEPRINT-0449-R02-AC-001)
*   **Given** a reserved payment intent, an authentic callback, and variants with changed bytes, merchant or tenant
*   **And** the operation or boundary of `BP-PAYMENT-CALLBACK-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: accept one cryptographically authenticated provider callback as provider evidence
*   **Then** deliver an authentic successful callback before initiation response and again after timeout/revocation
*   **And** settle the original reserved intent once and keep account/currency binding

#### Scenario: Initiation, acceptance, redirect and timeout cannot create a settled fact (BP-PAYMENT-SETTLE-AC-001)
*   **Given** a reserved payment intent, an authentic callback, and variants with changed bytes, merchant or tenant
*   **And** the operation or boundary of `BP-PAYMENT-SETTLE-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: recognize one exact provider settlement fact from authenticated account-bound conclusive evidence
*   **Then** initiation, acceptance, redirect and timeout cannot create a settled fact
*   **And** duplicate, contradictory or wrong-account evidence preserves one source-linked settlement or a visible indeterminate dispute

---

### US-19.8 — Reconcile indeterminate provider operations without a new charge

#### Scenario: Stable provider identity, retry/timeout, revocation and conflicting evidence never create a new charge (BP-PAYMENT-RECONCILE-AC-001)
*   **Given** an indeterminate operation, a revoked profile and conflicting status evidence
*   **And** the operation or boundary of `BP-PAYMENT-RECONCILE-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: reconcile one indeterminate provider operation to a conclusive or still-indeterminate state
*   **Then** stable provider identity, retry/timeout, revocation and conflicting evidence never create a new charge or release reservation before outcome proof

#### Scenario: Race refund/allocation with a late authenticated callback: conserve captured amount by account/currency (BP-BLUEPRINT-0058-R03-AC-001)
*   **Given** an indeterminate operation, a revoked profile and conflicting status evidence
*   **And** the case under test is: Race refund/allocation with a late authenticated callback
*   **And** the operation or boundary of `BP-PAYMENT-RECONCILE-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: reconcile one indeterminate provider operation to a conclusive or still-indeterminate state
*   **Then** race refund/allocation with a late authenticated callback: conserve captured amount by account/currency and keep ambiguous outcomes reserved until reconciliation

#### Scenario: A client redirect/prompt or ambiguous payment cannot mark fee settled or auto-reject application (BP-BLUEPRINT-0202-R02-AC-001)
*   **Given** an indeterminate operation, a revoked profile and conflicting status evidence
*   **And** the operation or boundary of `BP-PAYMENT-RECONCILE-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: reconcile one indeterminate provider operation to a conclusive or still-indeterminate state
*   **Then** A client redirect/prompt or ambiguous payment cannot mark fee settled or auto-reject application
*   **And** any nonpayment effect must preserve approved waiver/hardship/notice/appeal paths

#### Scenario: Drop the initiation response after the provider accepts it: the operation remains indeterminate with reservation (BP-BLUEPRINT-0263-R02-AC-001)
*   **Given** an indeterminate operation, a revoked profile and conflicting status evidence
*   **And** the case under test is: Drop the initiation response after the provider accepts it
*   **And** the operation or boundary of `BP-PAYMENT-RECONCILE-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: reconcile one indeterminate provider operation to a conclusive or still-indeterminate state
*   **Then** drop the initiation response after the provider accepts it: the operation remains indeterminate with reservation retained and no second charge until authoritative reconciliation

#### Scenario: Exercise callback-before-response, duplicate, reordered, late-success and conflicting-status callbacks (BP-BLUEPRINT-0264-R02-AC-001)
*   **Given** an indeterminate operation, a revoked profile and conflicting status evidence
*   **And** the operation or boundary of `BP-PAYMENT-RECONCILE-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: reconcile one indeterminate provider operation to a conclusive or still-indeterminate state
*   **Then** exercise callback-before-response, duplicate, reordered, late-success and conflicting-status callbacks
*   **And** forged canonical bytes or tenant/account mismatch never alter money

#### Scenario: Revoke profile, subscription and role after initiation (BP-BLUEPRINT-0266-R02-AC-001)
*   **Given** an indeterminate operation, a revoked profile and conflicting status evidence
*   **And** the operation or boundary of `BP-PAYMENT-RECONCILE-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: reconcile one indeterminate provider operation to a conclusive or still-indeterminate state
*   **Then** revoke profile, subscription and role after initiation
*   **And** new payments are denied while a minimally scoped service can reconcile, contain or correct the existing effect

#### Scenario: An offline draft cannot initiate a charge or display settled/failed provider status (BP-BLUEPRINT-0319-R02-AC-001)
*   **Given** an indeterminate operation, a revoked profile and conflicting status evidence
*   **And** the operation or boundary of `BP-PAYMENT-RECONCILE-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: reconcile one indeterminate provider operation to a conclusive or still-indeterminate state
*   **Then** an offline draft cannot initiate a charge or display settled/failed provider status
*   **And** lost initiation response after reconnect remains indeterminate and never invites another charge

#### Scenario: Connection loss, malformed proxy response and process death after possible effect all retain the same indeterminate (BP-BLUEPRINT-0320-R02-AC-001)
*   **Given** an indeterminate operation, a revoked profile and conflicting status evidence
*   **And** the operation or boundary of `BP-PAYMENT-RECONCILE-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: reconcile one indeterminate provider operation to a conclusive or still-indeterminate state
*   **Then** connection loss, malformed proxy response and process death after possible effect all retain the same indeterminate operation
*   **And** only authenticated status can resolve it

#### Scenario: An SMS, STK/USSD screen or browser redirect cannot mark settlement (BP-BLUEPRINT-0344-R03-AC-001)
*   **Given** an indeterminate operation, a revoked profile and conflicting status evidence
*   **And** the operation or boundary of `BP-PAYMENT-RECONCILE-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: reconcile one indeterminate provider operation to a conclusive or still-indeterminate state
*   **Then** an SMS, STK/USSD screen or browser redirect cannot mark settlement
*   **And** ambiguous bank matching remains a proposal unless exact authoritative account/intent/reference binding is proved

#### Scenario: Crash after callback receipt but before durable reconciliation/acknowledgement (BP-BLUEPRINT-0412-R02-AC-001)
*   **Given** an indeterminate operation, a revoked profile and conflicting status evidence
*   **And** the operation or boundary of `BP-PAYMENT-RECONCILE-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: reconcile one indeterminate provider operation to a conclusive or still-indeterminate state
*   **Then** crash after callback receipt but before durable reconciliation/acknowledgement
*   **And** provider retry resolves the same recorded event without a duplicate effect

#### Scenario: Deliver an authentic successful callback before initiation response and again after timeout/revocation (BP-BLUEPRINT-0449-R03-AC-001)
*   **Given** an indeterminate operation, a revoked profile and conflicting status evidence
*   **And** the operation or boundary of `BP-PAYMENT-RECONCILE-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: reconcile one indeterminate provider operation to a conclusive or still-indeterminate state
*   **Then** deliver an authentic successful callback before initiation response and again after timeout/revocation
*   **And** settle the original reserved intent once and keep account/currency binding

#### Scenario: Revoke the actor/profile after initiating a possibly completed payment (BP-BLUEPRINT-0477-AC-001)
*   **Given** an indeterminate operation, a revoked profile and conflicting status evidence
*   **And** the operation or boundary of `BP-PAYMENT-RECONCILE-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: reconcile one indeterminate provider operation to a conclusive or still-indeterminate state
*   **Then** revoke the actor/profile after initiating a possibly completed payment
*   **And** block new charges while a narrowly privileged reconciliation resolves that intent

#### Scenario: Lose provider response for a contribution, then retry and send a manual receipt (BP-BLUEPRINT-0710-R02-AC-001)
*   **Given** an indeterminate operation, a revoked profile and conflicting status evidence
*   **And** the operation or boundary of `BP-PAYMENT-RECONCILE-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: reconcile one indeterminate provider operation to a conclusive or still-indeterminate state
*   **Then** lose provider response for a contribution, then retry and send a manual receipt
*   **And** the original authentic settlement identity remains authoritative with no duplicate charge

---

### US-19.9 — Refund, reverse and dispute without rewriting settlement truth

#### Scenario: Excess/concurrent refund, stale approval, provider ambiguity, late outcome (BP-PAYMENT-REFUND-AC-001)
*   **Given** one settled source with remaining headroom, a configured separation of duties and a provider refund timeout
*   **And** the operation or boundary of `BP-PAYMENT-REFUND-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: request/approve/reconcile one exact refund under configured separation of duties
*   **Then** excess/concurrent refund, stale approval, provider ambiguity, late outcome and lost response retain one refundable headroom and never label provider success early

#### Scenario: Race refund/allocation with a late authenticated callback: conserve captured amount by account/currency (BP-BLUEPRINT-0058-R05-AC-001)
*   **Given** one settled source with remaining headroom, a configured separation of duties and a provider refund timeout
*   **And** the case under test is: Race refund/allocation with a late authenticated callback
*   **And** the operation or boundary of `BP-PAYMENT-REFUND-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: request/approve/reconcile one exact refund under configured separation of duties
*   **Then** race refund/allocation with a late authenticated callback: conserve captured amount by account/currency and keep ambiguous outcomes reserved until reconciliation

#### Scenario: Race refund, credit and reversal on one settled source: no transition exceeds remaining headroom (BP-BLUEPRINT-0269-R01-AC-001)
*   **Given** one settled source with remaining headroom, a configured separation of duties and a provider refund timeout
*   **And** the case under test is: Race refund, credit and reversal on one settled source
*   **And** the operation or boundary of `BP-PAYMENT-REFUND-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: request/approve/reconcile one exact refund under configured separation of duties
*   **Then** race refund, credit and reversal on one settled source: no transition exceeds remaining headroom
*   **And** provider refund timeout stays indeterminate and original receipts remain attributable

#### Scenario: Approve inbound collection only and attempt payout, recurring mandate or refund (BP-BLUEPRINT-0450-AC-001)
*   **Given** one settled source with remaining headroom, a configured separation of duties and a provider refund timeout
*   **And** the operation or boundary of `BP-PAYMENT-REFUND-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: request/approve/reconcile one exact refund under configured separation of duties
*   **Then** approve inbound collection only and attempt payout, recurring mandate or refund
*   **And** deny each capability lacking its own operation admission

#### Scenario: Create an invoice and provider initiation without settled funds (BP-BLUEPRINT-0476-R04-AC-001)
*   **Given** one settled source with remaining headroom, a configured separation of duties and a provider refund timeout
*   **And** the operation or boundary of `BP-PAYMENT-REFUND-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: request/approve/reconcile one exact refund under configured separation of duties
*   **Then** create an invoice and provider initiation without settled funds
*   **And** balance and receipt cannot represent settlement until the distinct authenticated ledger transition occurs

#### Scenario: Source settlement, authority, exact amount/currency, concurrent adjustment (BP-PAYMENT-REVERSAL-AC-001)
*   **Given** one settled source with remaining headroom, a configured separation of duties and a provider refund timeout
*   **And** the operation or boundary of `BP-PAYMENT-REVERSAL-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: record/reconcile one provider or manual reversal as a new ledger transition
*   **Then** source settlement, authority, exact amount/currency, concurrent adjustment and allocation effects preserve ledger conservation/history

#### Scenario: Race refund, credit and reversal on one settled source: no transition exceeds remaining headroom (BP-BLUEPRINT-0269-R02-AC-001)
*   **Given** one settled source with remaining headroom, a configured separation of duties and a provider refund timeout
*   **And** the case under test is: Race refund, credit and reversal on one settled source
*   **And** the operation or boundary of `BP-PAYMENT-REVERSAL-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: record/reconcile one provider or manual reversal as a new ledger transition
*   **Then** race refund, credit and reversal on one settled source: no transition exceeds remaining headroom
*   **And** provider refund timeout stays indeterminate and original receipts remain attributable

#### Scenario: Standing, evidence access, deadlines, provider states, provisional treatment, notice/appeal (BP-PAYMENT-DISPUTE-AC-001)
*   **Given** one settled source with remaining headroom, a configured separation of duties and a provider refund timeout
*   **And** the operation or boundary of `BP-PAYMENT-DISPUTE-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: open/resolve one payment dispute without silently altering settlement truth
*   **Then** standing, evidence access, deadlines, provider states, provisional treatment, notice/appeal and resolution remain versioned and exact

#### Scenario: Race refund, credit and reversal on one settled source: no transition exceeds remaining headroom (BP-BLUEPRINT-0269-R03-AC-001)
*   **Given** one settled source with remaining headroom, a configured separation of duties and a provider refund timeout
*   **And** the case under test is: Race refund, credit and reversal on one settled source
*   **And** the operation or boundary of `BP-PAYMENT-DISPUTE-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: open/resolve one payment dispute without silently altering settlement truth
*   **Then** race refund, credit and reversal on one settled source: no transition exceeds remaining headroom
*   **And** provider refund timeout stays indeterminate and original receipts remain attributable

#### Scenario: Create an invoice and provider initiation without settled funds (BP-BLUEPRINT-0476-R05-AC-001)
*   **Given** one settled source with remaining headroom, a configured separation of duties and a provider refund timeout
*   **And** the operation or boundary of `BP-PAYMENT-DISPUTE-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: open/resolve one payment dispute without silently altering settlement truth
*   **Then** create an invoice and provider initiation without settled funds
*   **And** balance and receipt cannot represent settlement until the distinct authenticated ledger transition occurs

---

### US-19.10 — Overdue policy and payment UX never deny education or score hardship

#### Scenario: Across a school timezone boundary, disputed or indeterminate value cannot trigger an unapproved penalty (BP-FINANCE-DUE-POLICY-AC-001)
*   **Given** a due date crossing the school timezone boundary, no approved due-policy, and a shared-device payer
*   **And** the operation or boundary of `BP-FINANCE-DUE-POLICY-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the controlled boundary is exercised, including by operations outside the granted capability set (outcome under test: overdue policy cannot silently deny education or safeguarding)
*   **Then** across a school timezone boundary, disputed or indeterminate value cannot trigger an unapproved penalty, meal restriction, document block or progression denial
*   **And** approved reminders follow grace and appeal rules. With the due-policy absent or missing its grace, notice, fairness, partial-value, dispute or appeal decision, crossing a school-local due date creates no overdue label, reminder, penalty or restriction. A disputed, partial or indeterminate settlement cannot automatically deny admission, progression, transfer, graduation, documents, meals, health or safeguarding access
*   **And** the case remains visible for authorized review

#### Scenario: A shared-device low-literacy payer sees exact fees/currency and safe alternatives (BP-PAYMENT-ACCESSIBLE-UX-AC-001)
*   **Given** a due date crossing the school timezone boundary, no approved due-policy, and a shared-device payer
*   **And** the operation or boundary of `BP-PAYMENT-ACCESSIBLE-UX-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the controlled boundary is exercised, including by operations outside the granted capability set (outcome under test: payment UX supports privacy, literacy and uncertain outcomes without scoring hardship)
*   **Then** A shared-device low-literacy payer sees exact fees/currency and safe alternatives
*   **And** A timeout says reconciliation pending and prior payment timing cannot restrict a learner

---

## Test Coverage Map

One row per `ac_map` entry of every graph task; machine-readable twin: `features/anchors/BPA-FINANCE-COLLECTION.json`. D1 rows prove the specification trace; D2 the nonactivating policy-input and target-contract boundary; D3 the server trust/data primitive; D4 the joined journey across admitted surfaces; D5 target acceptance, adverse cases, mutation and recovery evidence.

| Scenario | Task | Requirement | AC | Executable anchor |
|---|---|---|---|---|
| US-19.1 Stale version, wrong school/cohort/currency, overlapping applicability | PRODUCT-D1-BPA-FINANCE-COLLECTION | BP-FEE-ITEM-001 | BP-FEE-ITEM-AC-001 | `SPEC-CASE requirement-trace` |
| US-19.1 Create two sibling-school policies with differing currency and discount eligibility: draft creation cannot charge a | PRODUCT-D1-BPA-FINANCE-COLLECTION | BP-FEE-ITEM-001 | BP-BLUEPRINT-0250-R01-AC-001 | `SPEC-CASE requirement-trace` |
| US-19.1 A draft fee cannot issue an invoice | PRODUCT-D1-BPA-FINANCE-COLLECTION | BP-FEE-ITEM-001 | BP-BLUEPRINT-0251-R01-AC-001 | `SPEC-CASE requirement-trace` |
| US-19.1 A draft with ambiguous cohort, currency, due rule or discount precedence cannot publish or issue obligations | PRODUCT-D1-BPA-FINANCE-COLLECTION | BP-FEE-POLICY-DRAFT-001 | BP-FEE-POLICY-DRAFT-AC-001 | `SPEC-CASE requirement-trace` |
| US-19.2 Concurrent publication freezes one exact version | PRODUCT-D1-BPA-FINANCE-COLLECTION | BP-FEE-POLICY-PUBLISH-001 | BP-FEE-POLICY-PUBLISH-AC-001 | `SPEC-CASE requirement-trace` |
| US-19.10 Across a school timezone boundary, disputed or indeterminate value cannot trigger an unapproved penalty | PRODUCT-D1-BPA-FINANCE-COLLECTION | BP-FINANCE-DUE-POLICY-001 | BP-FINANCE-DUE-POLICY-AC-001 | `SPEC-CASE requirement-trace` |
| US-19.5 Excess/cross-currency/cross-payer credit, concurrent allocation, reversal | PRODUCT-D1-BPA-FINANCE-COLLECTION | BP-INVOICE-CREDIT-001 | BP-INVOICE-CREDIT-AC-001 | `SPEC-CASE requirement-trace` |
| US-19.5 Correct a fee after an invoice is issued and partly settled: issue a linked credit/superseding fact | PRODUCT-D1-BPA-FINANCE-COLLECTION | BP-INVOICE-CREDIT-001 | BP-BLUEPRINT-0256-R01-AC-001 | `SPEC-CASE requirement-trace` |
| US-19.5 Race refund, credit and reversal on one settled source: no transition exceeds remaining headroom | PRODUCT-D1-BPA-FINANCE-COLLECTION | BP-INVOICE-CREDIT-001 | BP-BLUEPRINT-0269-R04-AC-001 | `SPEC-CASE requirement-trace` |
| US-19.3 Concurrency, replay, changed membership/rule, partial batch and lost response yield one exact obligation per operation | PRODUCT-D1-BPA-FINANCE-COLLECTION | BP-INVOICE-ISSUE-001 | BP-INVOICE-ISSUE-AC-001 | `SPEC-CASE requirement-trace` |
| US-19.3 A client redirect/prompt or ambiguous payment cannot mark fee settled or auto-reject application | PRODUCT-D1-BPA-FINANCE-COLLECTION | BP-INVOICE-ISSUE-001 | BP-BLUEPRINT-0202-R01-AC-001 | `SPEC-CASE requirement-trace` |
| US-19.3 A draft fee cannot issue an invoice | PRODUCT-D1-BPA-FINANCE-COLLECTION | BP-INVOICE-ISSUE-001 | BP-BLUEPRINT-0251-R02-AC-001 | `SPEC-CASE requirement-trace` |
| US-19.3 Change enrollment after cohort capture: existing batch preserves its cohort | PRODUCT-D1-BPA-FINANCE-COLLECTION | BP-INVOICE-ISSUE-001 | BP-BLUEPRINT-0252-R01-AC-001 | `SPEC-CASE requirement-trace` |
| US-19.3 Missing currency, duplicate payer linkage and stale enrollment each produce a visible per-item refusal | PRODUCT-D1-BPA-FINANCE-COLLECTION | BP-INVOICE-ISSUE-001 | BP-BLUEPRINT-0253-R01-AC-001 | `SPEC-CASE requirement-trace` |
| US-19.3 Kill the worker after one invoice commits but before acknowledgement | PRODUCT-D1-BPA-FINANCE-COLLECTION | BP-INVOICE-ISSUE-001 | BP-BLUEPRINT-0254-R01-AC-001 | `SPEC-CASE requirement-trace` |
| US-19.3 A document names its exact committed invoice version | PRODUCT-D1-BPA-FINANCE-COLLECTION | BP-INVOICE-ISSUE-001 | BP-BLUEPRINT-0255-R01-AC-001 | `SPEC-CASE requirement-trace` |
| US-19.3 Create an invoice and provider initiation without settled funds | PRODUCT-D1-BPA-FINANCE-COLLECTION | BP-INVOICE-ISSUE-001 | BP-BLUEPRINT-0476-R01-AC-001 | `SPEC-CASE requirement-trace` |
| US-19.5 A waiver cannot impersonate cash/provider settlement or reuse credit/refund authority | PRODUCT-D1-BPA-FINANCE-COLLECTION | BP-INVOICE-WAIVER-001 | BP-INVOICE-WAIVER-AC-001 | `SPEC-CASE requirement-trace` |
| US-19.10 A shared-device low-literacy payer sees exact fees/currency and safe alternatives | PRODUCT-D1-BPA-FINANCE-COLLECTION | BP-PAYMENT-ACCESSIBLE-UX-001 | BP-PAYMENT-ACCESSIBLE-UX-AC-001 | `SPEC-CASE requirement-trace` |
| US-19.4 Concurrent/partial allocation, wrong learner/payer/currency, excess amount and correction conserve total captured | PRODUCT-D1-BPA-FINANCE-COLLECTION | BP-PAYMENT-ALLOCATE-001 | BP-PAYMENT-ALLOCATE-AC-001 | `SPEC-CASE requirement-trace` |
| US-19.4 Race refund/allocation with a late authenticated callback: conserve captured amount by account/currency | PRODUCT-D1-BPA-FINANCE-COLLECTION | BP-PAYMENT-ALLOCATE-001 | BP-BLUEPRINT-0058-R04-AC-001 | `SPEC-CASE requirement-trace` |
| US-19.4 Two concurrent submissions reuse the same bank reference and two corrections compete for remaining value: at most one | PRODUCT-D1-BPA-FINANCE-COLLECTION | BP-PAYMENT-ALLOCATE-001 | BP-BLUEPRINT-0259-R02-AC-001 | `SPEC-CASE requirement-trace` |
| US-19.4 Concurrent initiation against the same obligation cannot reserve more headroom than available | PRODUCT-D1-BPA-FINANCE-COLLECTION | BP-PAYMENT-ALLOCATE-001 | BP-BLUEPRINT-0261-R02-AC-001 | `SPEC-CASE requirement-trace` |
| US-19.4 Concurrent allocations racing on settlement and obligation both conserve exact value | PRODUCT-D1-BPA-FINANCE-COLLECTION | BP-PAYMENT-ALLOCATE-001 | BP-BLUEPRINT-0265-R01-AC-001 | `SPEC-CASE requirement-trace` |
| US-19.4 Without an approved allocation policy, settled value stays visibly unallocated | PRODUCT-D1-BPA-FINANCE-COLLECTION | BP-PAYMENT-ALLOCATE-001 | BP-BLUEPRINT-0268-R01-AC-001 | `SPEC-CASE requirement-trace` |
| US-19.4 Create an invoice and provider initiation without settled funds | PRODUCT-D1-BPA-FINANCE-COLLECTION | BP-PAYMENT-ALLOCATE-001 | BP-BLUEPRINT-0476-R03-AC-001 | `SPEC-CASE requirement-trace` |
| US-19.7 Wrong merchant/environment/tenant, forged/replayed/late/out-of-order callback, reused provider ID | PRODUCT-D1-BPA-FINANCE-COLLECTION | BP-PAYMENT-CALLBACK-001 | BP-PAYMENT-CALLBACK-AC-001 | `SPEC-CASE requirement-trace` |
| US-19.7 Race refund/allocation with a late authenticated callback: conserve captured amount by account/currency | PRODUCT-D1-BPA-FINANCE-COLLECTION | BP-PAYMENT-CALLBACK-001 | BP-BLUEPRINT-0058-R02-AC-001 | `SPEC-CASE requirement-trace` |
| US-19.7 Mark a webhook public and submit forged/replayed wrong-merchant callback: provider authentication | PRODUCT-D1-BPA-FINANCE-COLLECTION | BP-PAYMENT-CALLBACK-001 | BP-BLUEPRINT-0141-R01-AC-001 | `SPEC-CASE requirement-trace` |
| US-19.7 Exercise callback-before-response, duplicate, reordered, late-success and conflicting-status callbacks | PRODUCT-D1-BPA-FINANCE-COLLECTION | BP-PAYMENT-CALLBACK-001 | BP-BLUEPRINT-0264-R01-AC-001 | `SPEC-CASE requirement-trace` |
| US-19.7 An SMS, STK/USSD screen or browser redirect cannot mark settlement | PRODUCT-D1-BPA-FINANCE-COLLECTION | BP-PAYMENT-CALLBACK-001 | BP-BLUEPRINT-0344-R02-AC-001 | `SPEC-CASE requirement-trace` |
| US-19.7 Change raw callback bytes, account routing, timestamp or nonce while retaining the signature | PRODUCT-D1-BPA-FINANCE-COLLECTION | BP-PAYMENT-CALLBACK-001 | BP-BLUEPRINT-0411-AC-001 | `SPEC-CASE requirement-trace` |
| US-19.7 Crash after callback receipt but before durable reconciliation/acknowledgement | PRODUCT-D1-BPA-FINANCE-COLLECTION | BP-PAYMENT-CALLBACK-001 | BP-BLUEPRINT-0412-R01-AC-001 | `SPEC-CASE requirement-trace` |
| US-19.7 Deliver an authentic successful callback before initiation response and again after timeout/revocation | PRODUCT-D1-BPA-FINANCE-COLLECTION | BP-PAYMENT-CALLBACK-001 | BP-BLUEPRINT-0449-R02-AC-001 | `SPEC-CASE requirement-trace` |
| US-19.9 Standing, evidence access, deadlines, provider states, provisional treatment, notice/appeal | PRODUCT-D1-BPA-FINANCE-COLLECTION | BP-PAYMENT-DISPUTE-001 | BP-PAYMENT-DISPUTE-AC-001 | `SPEC-CASE requirement-trace` |
| US-19.9 Race refund, credit and reversal on one settled source: no transition exceeds remaining headroom | PRODUCT-D1-BPA-FINANCE-COLLECTION | BP-PAYMENT-DISPUTE-001 | BP-BLUEPRINT-0269-R03-AC-001 | `SPEC-CASE requirement-trace` |
| US-19.9 Create an invoice and provider initiation without settled funds | PRODUCT-D1-BPA-FINANCE-COLLECTION | BP-PAYMENT-DISPUTE-001 | BP-BLUEPRINT-0476-R05-AC-001 | `SPEC-CASE requirement-trace` |
| US-19.6 One intent_id and its idempotency_key binding, exact amount/currency, actor/payer/tenant/resource scope | PRODUCT-D1-BPA-FINANCE-COLLECTION | BP-PAYMENT-INITIATE-001 | BP-PAYMENT-INITIATE-AC-001 | `SPEC-CASE requirement-trace` |
| US-19.6 Race refund/allocation with a late authenticated callback: conserve captured amount by account/currency | PRODUCT-D1-BPA-FINANCE-COLLECTION | BP-PAYMENT-INITIATE-001 | BP-BLUEPRINT-0058-R01-AC-001 | `SPEC-CASE requirement-trace` |
| US-19.6 Concurrent initiation against the same obligation cannot reserve more headroom than available | PRODUCT-D1-BPA-FINANCE-COLLECTION | BP-PAYMENT-INITIATE-001 | BP-BLUEPRINT-0261-R01-AC-001 | `SPEC-CASE requirement-trace` |
| US-19.6 Changing client amount, callback identity, merchant or currency cannot alter the authorized request | PRODUCT-D1-BPA-FINANCE-COLLECTION | BP-PAYMENT-INITIATE-001 | BP-BLUEPRINT-0262-R01-AC-001 | `SPEC-CASE requirement-trace` |
| US-19.6 Drop the initiation response after the provider accepts it: the operation remains indeterminate with reservation | PRODUCT-D1-BPA-FINANCE-COLLECTION | BP-PAYMENT-INITIATE-001 | BP-BLUEPRINT-0263-R01-AC-001 | `SPEC-CASE requirement-trace` |
| US-19.6 An award creates neither payment success nor a mutable invoice balance | PRODUCT-D1-BPA-FINANCE-COLLECTION | BP-PAYMENT-INITIATE-001 | BP-BLUEPRINT-0273-R02-AC-001 | `SPEC-CASE requirement-trace` |
| US-19.6 An offline draft cannot initiate a charge or display settled/failed provider status | PRODUCT-D1-BPA-FINANCE-COLLECTION | BP-PAYMENT-INITIATE-001 | BP-BLUEPRINT-0319-R01-AC-001 | `SPEC-CASE requirement-trace` |
| US-19.6 Deliver an authentic successful callback before initiation response and again after timeout/revocation | PRODUCT-D1-BPA-FINANCE-COLLECTION | BP-PAYMENT-INITIATE-001 | BP-BLUEPRINT-0449-R01-AC-001 | `SPEC-CASE requirement-trace` |
| US-19.6 Create an invoice and provider initiation without settled funds | PRODUCT-D1-BPA-FINANCE-COLLECTION | BP-PAYMENT-INITIATE-001 | BP-BLUEPRINT-0476-R02-AC-001 | `SPEC-CASE requirement-trace` |
| US-19.6 Lose provider response for a contribution, then retry and send a manual receipt | PRODUCT-D1-BPA-FINANCE-COLLECTION | BP-PAYMENT-INITIATE-001 | BP-BLUEPRINT-0710-R01-AC-001 | `SPEC-CASE requirement-trace` |
| US-19.6 Seed raw card-data and provider-credential canaries across every BrightPath web/native client, log, queue | PRODUCT-D1-BPA-FINANCE-COLLECTION | BP-PAYMENT-INITIATE-001 | BP-BLUEPRINT-0450-FRESH010-AC-001 | `SPEC-CASE requirement-trace` |
| US-19.8 Stable provider identity, retry/timeout, revocation and conflicting evidence never create a new charge | PRODUCT-D1-BPA-FINANCE-COLLECTION | BP-PAYMENT-RECONCILE-001 | BP-PAYMENT-RECONCILE-AC-001 | `SPEC-CASE requirement-trace` |
| US-19.8 Race refund/allocation with a late authenticated callback: conserve captured amount by account/currency | PRODUCT-D1-BPA-FINANCE-COLLECTION | BP-PAYMENT-RECONCILE-001 | BP-BLUEPRINT-0058-R03-AC-001 | `SPEC-CASE requirement-trace` |
| US-19.8 A client redirect/prompt or ambiguous payment cannot mark fee settled or auto-reject application | PRODUCT-D1-BPA-FINANCE-COLLECTION | BP-PAYMENT-RECONCILE-001 | BP-BLUEPRINT-0202-R02-AC-001 | `SPEC-CASE requirement-trace` |
| US-19.8 Drop the initiation response after the provider accepts it: the operation remains indeterminate with reservation | PRODUCT-D1-BPA-FINANCE-COLLECTION | BP-PAYMENT-RECONCILE-001 | BP-BLUEPRINT-0263-R02-AC-001 | `SPEC-CASE requirement-trace` |
| US-19.8 Exercise callback-before-response, duplicate, reordered, late-success and conflicting-status callbacks | PRODUCT-D1-BPA-FINANCE-COLLECTION | BP-PAYMENT-RECONCILE-001 | BP-BLUEPRINT-0264-R02-AC-001 | `SPEC-CASE requirement-trace` |
| US-19.8 Revoke profile, subscription and role after initiation | PRODUCT-D1-BPA-FINANCE-COLLECTION | BP-PAYMENT-RECONCILE-001 | BP-BLUEPRINT-0266-R02-AC-001 | `SPEC-CASE requirement-trace` |
| US-19.8 An offline draft cannot initiate a charge or display settled/failed provider status | PRODUCT-D1-BPA-FINANCE-COLLECTION | BP-PAYMENT-RECONCILE-001 | BP-BLUEPRINT-0319-R02-AC-001 | `SPEC-CASE requirement-trace` |
| US-19.8 Connection loss, malformed proxy response and process death after possible effect all retain the same indeterminate | PRODUCT-D1-BPA-FINANCE-COLLECTION | BP-PAYMENT-RECONCILE-001 | BP-BLUEPRINT-0320-R02-AC-001 | `SPEC-CASE requirement-trace` |
| US-19.8 An SMS, STK/USSD screen or browser redirect cannot mark settlement | PRODUCT-D1-BPA-FINANCE-COLLECTION | BP-PAYMENT-RECONCILE-001 | BP-BLUEPRINT-0344-R03-AC-001 | `SPEC-CASE requirement-trace` |
| US-19.8 Crash after callback receipt but before durable reconciliation/acknowledgement | PRODUCT-D1-BPA-FINANCE-COLLECTION | BP-PAYMENT-RECONCILE-001 | BP-BLUEPRINT-0412-R02-AC-001 | `SPEC-CASE requirement-trace` |
| US-19.8 Deliver an authentic successful callback before initiation response and again after timeout/revocation | PRODUCT-D1-BPA-FINANCE-COLLECTION | BP-PAYMENT-RECONCILE-001 | BP-BLUEPRINT-0449-R03-AC-001 | `SPEC-CASE requirement-trace` |
| US-19.8 Revoke the actor/profile after initiating a possibly completed payment | PRODUCT-D1-BPA-FINANCE-COLLECTION | BP-PAYMENT-RECONCILE-001 | BP-BLUEPRINT-0477-AC-001 | `SPEC-CASE requirement-trace` |
| US-19.8 Lose provider response for a contribution, then retry and send a manual receipt | PRODUCT-D1-BPA-FINANCE-COLLECTION | BP-PAYMENT-RECONCILE-001 | BP-BLUEPRINT-0710-R02-AC-001 | `SPEC-CASE requirement-trace` |
| US-19.9 Excess/concurrent refund, stale approval, provider ambiguity, late outcome | PRODUCT-D1-BPA-FINANCE-COLLECTION | BP-PAYMENT-REFUND-001 | BP-PAYMENT-REFUND-AC-001 | `SPEC-CASE requirement-trace` |
| US-19.9 Race refund/allocation with a late authenticated callback: conserve captured amount by account/currency | PRODUCT-D1-BPA-FINANCE-COLLECTION | BP-PAYMENT-REFUND-001 | BP-BLUEPRINT-0058-R05-AC-001 | `SPEC-CASE requirement-trace` |
| US-19.9 Race refund, credit and reversal on one settled source: no transition exceeds remaining headroom | PRODUCT-D1-BPA-FINANCE-COLLECTION | BP-PAYMENT-REFUND-001 | BP-BLUEPRINT-0269-R01-AC-001 | `SPEC-CASE requirement-trace` |
| US-19.9 Approve inbound collection only and attempt payout, recurring mandate or refund | PRODUCT-D1-BPA-FINANCE-COLLECTION | BP-PAYMENT-REFUND-001 | BP-BLUEPRINT-0450-AC-001 | `SPEC-CASE requirement-trace` |
| US-19.9 Create an invoice and provider initiation without settled funds | PRODUCT-D1-BPA-FINANCE-COLLECTION | BP-PAYMENT-REFUND-001 | BP-BLUEPRINT-0476-R04-AC-001 | `SPEC-CASE requirement-trace` |
| US-19.9 Source settlement, authority, exact amount/currency, concurrent adjustment | PRODUCT-D1-BPA-FINANCE-COLLECTION | BP-PAYMENT-REVERSAL-001 | BP-PAYMENT-REVERSAL-AC-001 | `SPEC-CASE requirement-trace` |
| US-19.9 Race refund, credit and reversal on one settled source: no transition exceeds remaining headroom | PRODUCT-D1-BPA-FINANCE-COLLECTION | BP-PAYMENT-REVERSAL-001 | BP-BLUEPRINT-0269-R02-AC-001 | `SPEC-CASE requirement-trace` |
| US-19.7 Initiation, acceptance, redirect and timeout cannot create a settled fact | PRODUCT-D1-BPA-FINANCE-COLLECTION | BP-PAYMENT-SETTLE-001 | BP-PAYMENT-SETTLE-AC-001 | `SPEC-CASE requirement-trace` |
| US-19.1 Stale version, wrong school/cohort/currency, overlapping applicability | PRODUCT-D2-BPA-FINANCE-COLLECTION | BP-FEE-ITEM-001 | BP-FEE-ITEM-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-policy-helper.spec.ts::FinanceCollection policy helper BP-FEE-ITEM-AC-001 stale version, wrong school/cohort/currency` |
| US-19.1 Create two sibling-school policies with differing currency and discount eligibility: draft creation cannot charge a | PRODUCT-D2-BPA-FINANCE-COLLECTION | BP-FEE-ITEM-001 | BP-BLUEPRINT-0250-R01-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-policy-helper.spec.ts::FinanceCollection policy helper BP-BLUEPRINT-0250-R01-AC-001 create two sibling-school policies with differing currency` |
| US-19.1 A draft fee cannot issue an invoice | PRODUCT-D2-BPA-FINANCE-COLLECTION | BP-FEE-ITEM-001 | BP-BLUEPRINT-0251-R01-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-policy-helper.spec.ts::FinanceCollection policy helper BP-BLUEPRINT-0251-R01-AC-001 a draft fee cannot issue an invoice` |
| US-19.1 A draft with ambiguous cohort, currency, due rule or discount precedence cannot publish or issue obligations | PRODUCT-D2-BPA-FINANCE-COLLECTION | BP-FEE-POLICY-DRAFT-001 | BP-FEE-POLICY-DRAFT-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-policy-helper.spec.ts::FinanceCollection policy helper BP-FEE-POLICY-DRAFT-AC-001 a draft with ambiguous cohort, currency, due rule` |
| US-19.2 Concurrent publication freezes one exact version | PRODUCT-D2-BPA-FINANCE-COLLECTION | BP-FEE-POLICY-PUBLISH-001 | BP-FEE-POLICY-PUBLISH-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-policy-helper.spec.ts::FinanceCollection policy helper BP-FEE-POLICY-PUBLISH-AC-001 concurrent publication freezes one exact version` |
| US-19.10 Across a school timezone boundary, disputed or indeterminate value cannot trigger an unapproved penalty | PRODUCT-D2-BPA-FINANCE-COLLECTION | BP-FINANCE-DUE-POLICY-001 | BP-FINANCE-DUE-POLICY-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-policy-helper.spec.ts::FinanceCollection policy helper BP-FINANCE-DUE-POLICY-AC-001 across a school timezone boundary, disputed` |
| US-19.5 Excess/cross-currency/cross-payer credit, concurrent allocation, reversal | PRODUCT-D2-BPA-FINANCE-COLLECTION | BP-INVOICE-CREDIT-001 | BP-INVOICE-CREDIT-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-policy-helper.spec.ts::FinanceCollection policy helper BP-INVOICE-CREDIT-AC-001 excess/cross-currency/cross-payer credit, concurrent allocation` |
| US-19.5 Correct a fee after an invoice is issued and partly settled: issue a linked credit/superseding fact | PRODUCT-D2-BPA-FINANCE-COLLECTION | BP-INVOICE-CREDIT-001 | BP-BLUEPRINT-0256-R01-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-policy-helper.spec.ts::FinanceCollection policy helper BP-BLUEPRINT-0256-R01-AC-001 correct a fee after an invoice is issued` |
| US-19.5 Race refund, credit and reversal on one settled source: no transition exceeds remaining headroom | PRODUCT-D2-BPA-FINANCE-COLLECTION | BP-INVOICE-CREDIT-001 | BP-BLUEPRINT-0269-R04-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-policy-helper.spec.ts::FinanceCollection policy helper BP-BLUEPRINT-0269-R04-AC-001 race refund, credit and reversal on one settled source: no transition` |
| US-19.3 Concurrency, replay, changed membership/rule, partial batch and lost response yield one exact obligation per operation | PRODUCT-D2-BPA-FINANCE-COLLECTION | BP-INVOICE-ISSUE-001 | BP-INVOICE-ISSUE-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-policy-helper.spec.ts::FinanceCollection policy helper BP-INVOICE-ISSUE-AC-001 concurrency, replay, changed membership/rule, partial batch` |
| US-19.3 A client redirect/prompt or ambiguous payment cannot mark fee settled or auto-reject application | PRODUCT-D2-BPA-FINANCE-COLLECTION | BP-INVOICE-ISSUE-001 | BP-BLUEPRINT-0202-R01-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-policy-helper.spec.ts::FinanceCollection policy helper BP-BLUEPRINT-0202-R01-AC-001 a client redirect/prompt or ambiguous payment cannot mark fee settled` |
| US-19.3 A draft fee cannot issue an invoice | PRODUCT-D2-BPA-FINANCE-COLLECTION | BP-INVOICE-ISSUE-001 | BP-BLUEPRINT-0251-R02-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-policy-helper.spec.ts::FinanceCollection policy helper BP-BLUEPRINT-0251-R02-AC-001 a draft fee cannot issue an invoice` |
| US-19.3 Change enrollment after cohort capture: existing batch preserves its cohort | PRODUCT-D2-BPA-FINANCE-COLLECTION | BP-INVOICE-ISSUE-001 | BP-BLUEPRINT-0252-R01-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-policy-helper.spec.ts::FinanceCollection policy helper BP-BLUEPRINT-0252-R01-AC-001 change enrollment after cohort capture: existing batch preserves its` |
| US-19.3 Missing currency, duplicate payer linkage and stale enrollment each produce a visible per-item refusal | PRODUCT-D2-BPA-FINANCE-COLLECTION | BP-INVOICE-ISSUE-001 | BP-BLUEPRINT-0253-R01-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-policy-helper.spec.ts::FinanceCollection policy helper BP-BLUEPRINT-0253-R01-AC-001 missing currency, duplicate payer linkage` |
| US-19.3 Kill the worker after one invoice commits but before acknowledgement | PRODUCT-D2-BPA-FINANCE-COLLECTION | BP-INVOICE-ISSUE-001 | BP-BLUEPRINT-0254-R01-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-policy-helper.spec.ts::FinanceCollection policy helper BP-BLUEPRINT-0254-R01-AC-001 kill the worker after one invoice commits but before acknowledgement` |
| US-19.3 A document names its exact committed invoice version | PRODUCT-D2-BPA-FINANCE-COLLECTION | BP-INVOICE-ISSUE-001 | BP-BLUEPRINT-0255-R01-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-policy-helper.spec.ts::FinanceCollection policy helper BP-BLUEPRINT-0255-R01-AC-001 a document names its exact committed invoice version` |
| US-19.3 Create an invoice and provider initiation without settled funds | PRODUCT-D2-BPA-FINANCE-COLLECTION | BP-INVOICE-ISSUE-001 | BP-BLUEPRINT-0476-R01-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-policy-helper.spec.ts::FinanceCollection policy helper BP-BLUEPRINT-0476-R01-AC-001 create an invoice and provider initiation without settled funds` |
| US-19.5 A waiver cannot impersonate cash/provider settlement or reuse credit/refund authority | PRODUCT-D2-BPA-FINANCE-COLLECTION | BP-INVOICE-WAIVER-001 | BP-INVOICE-WAIVER-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-policy-helper.spec.ts::FinanceCollection policy helper BP-INVOICE-WAIVER-AC-001 a waiver cannot impersonate cash/provider settlement` |
| US-19.10 A shared-device low-literacy payer sees exact fees/currency and safe alternatives | PRODUCT-D2-BPA-FINANCE-COLLECTION | BP-PAYMENT-ACCESSIBLE-UX-001 | BP-PAYMENT-ACCESSIBLE-UX-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-policy-helper.spec.ts::FinanceCollection policy helper BP-PAYMENT-ACCESSIBLE-UX-AC-001 a shared-device low-literacy payer sees exact fees/currency` |
| US-19.4 Concurrent/partial allocation, wrong learner/payer/currency, excess amount and correction conserve total captured | PRODUCT-D2-BPA-FINANCE-COLLECTION | BP-PAYMENT-ALLOCATE-001 | BP-PAYMENT-ALLOCATE-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-policy-helper.spec.ts::FinanceCollection policy helper BP-PAYMENT-ALLOCATE-AC-001 concurrent/partial allocation, wrong learner/payer/currency` |
| US-19.4 Race refund/allocation with a late authenticated callback: conserve captured amount by account/currency | PRODUCT-D2-BPA-FINANCE-COLLECTION | BP-PAYMENT-ALLOCATE-001 | BP-BLUEPRINT-0058-R04-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-policy-helper.spec.ts::FinanceCollection policy helper BP-BLUEPRINT-0058-R04-AC-001 race refund/allocation with a late authenticated callback: conserve` |
| US-19.4 Two concurrent submissions reuse the same bank reference and two corrections compete for remaining value: at most one | PRODUCT-D2-BPA-FINANCE-COLLECTION | BP-PAYMENT-ALLOCATE-001 | BP-BLUEPRINT-0259-R02-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-policy-helper.spec.ts::FinanceCollection policy helper BP-BLUEPRINT-0259-R02-AC-001 two concurrent submissions reuse the same bank reference` |
| US-19.4 Concurrent initiation against the same obligation cannot reserve more headroom than available | PRODUCT-D2-BPA-FINANCE-COLLECTION | BP-PAYMENT-ALLOCATE-001 | BP-BLUEPRINT-0261-R02-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-policy-helper.spec.ts::FinanceCollection policy helper BP-BLUEPRINT-0261-R02-AC-001 concurrent initiation against the same obligation cannot reserve more` |
| US-19.4 Concurrent allocations racing on settlement and obligation both conserve exact value | PRODUCT-D2-BPA-FINANCE-COLLECTION | BP-PAYMENT-ALLOCATE-001 | BP-BLUEPRINT-0265-R01-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-policy-helper.spec.ts::FinanceCollection policy helper BP-BLUEPRINT-0265-R01-AC-001 concurrent allocations racing on settlement` |
| US-19.4 Without an approved allocation policy, settled value stays visibly unallocated | PRODUCT-D2-BPA-FINANCE-COLLECTION | BP-PAYMENT-ALLOCATE-001 | BP-BLUEPRINT-0268-R01-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-policy-helper.spec.ts::FinanceCollection policy helper BP-BLUEPRINT-0268-R01-AC-001 without an approved allocation policy` |
| US-19.4 Create an invoice and provider initiation without settled funds | PRODUCT-D2-BPA-FINANCE-COLLECTION | BP-PAYMENT-ALLOCATE-001 | BP-BLUEPRINT-0476-R03-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-policy-helper.spec.ts::FinanceCollection policy helper BP-BLUEPRINT-0476-R03-AC-001 create an invoice and provider initiation without settled funds` |
| US-19.7 Wrong merchant/environment/tenant, forged/replayed/late/out-of-order callback, reused provider ID | PRODUCT-D2-BPA-FINANCE-COLLECTION | BP-PAYMENT-CALLBACK-001 | BP-PAYMENT-CALLBACK-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-policy-helper.spec.ts::FinanceCollection policy helper BP-PAYMENT-CALLBACK-AC-001 wrong merchant/environment/tenant, forged/replayed/late/out-of-order` |
| US-19.7 Race refund/allocation with a late authenticated callback: conserve captured amount by account/currency | PRODUCT-D2-BPA-FINANCE-COLLECTION | BP-PAYMENT-CALLBACK-001 | BP-BLUEPRINT-0058-R02-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-policy-helper.spec.ts::FinanceCollection policy helper BP-BLUEPRINT-0058-R02-AC-001 race refund/allocation with a late authenticated callback: conserve` |
| US-19.7 Mark a webhook public and submit forged/replayed wrong-merchant callback: provider authentication | PRODUCT-D2-BPA-FINANCE-COLLECTION | BP-PAYMENT-CALLBACK-001 | BP-BLUEPRINT-0141-R01-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-policy-helper.spec.ts::FinanceCollection policy helper BP-BLUEPRINT-0141-R01-AC-001 mark a webhook public and submit forged/replayed wrong-merchant` |
| US-19.7 Exercise callback-before-response, duplicate, reordered, late-success and conflicting-status callbacks | PRODUCT-D2-BPA-FINANCE-COLLECTION | BP-PAYMENT-CALLBACK-001 | BP-BLUEPRINT-0264-R01-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-policy-helper.spec.ts::FinanceCollection policy helper BP-BLUEPRINT-0264-R01-AC-001 exercise callback-before-response, duplicate, reordered` |
| US-19.7 An SMS, STK/USSD screen or browser redirect cannot mark settlement | PRODUCT-D2-BPA-FINANCE-COLLECTION | BP-PAYMENT-CALLBACK-001 | BP-BLUEPRINT-0344-R02-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-policy-helper.spec.ts::FinanceCollection policy helper BP-BLUEPRINT-0344-R02-AC-001 an sms, stk/ussd screen or browser redirect cannot mark settlement` |
| US-19.7 Change raw callback bytes, account routing, timestamp or nonce while retaining the signature | PRODUCT-D2-BPA-FINANCE-COLLECTION | BP-PAYMENT-CALLBACK-001 | BP-BLUEPRINT-0411-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-policy-helper.spec.ts::FinanceCollection policy helper BP-BLUEPRINT-0411-AC-001 change raw callback bytes, account routing, timestamp` |
| US-19.7 Crash after callback receipt but before durable reconciliation/acknowledgement | PRODUCT-D2-BPA-FINANCE-COLLECTION | BP-PAYMENT-CALLBACK-001 | BP-BLUEPRINT-0412-R01-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-policy-helper.spec.ts::FinanceCollection policy helper BP-BLUEPRINT-0412-R01-AC-001 crash after callback receipt but before durable` |
| US-19.7 Deliver an authentic successful callback before initiation response and again after timeout/revocation | PRODUCT-D2-BPA-FINANCE-COLLECTION | BP-PAYMENT-CALLBACK-001 | BP-BLUEPRINT-0449-R02-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-policy-helper.spec.ts::FinanceCollection policy helper BP-BLUEPRINT-0449-R02-AC-001 deliver an authentic successful callback before initiation response` |
| US-19.9 Standing, evidence access, deadlines, provider states, provisional treatment, notice/appeal | PRODUCT-D2-BPA-FINANCE-COLLECTION | BP-PAYMENT-DISPUTE-001 | BP-PAYMENT-DISPUTE-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-policy-helper.spec.ts::FinanceCollection policy helper BP-PAYMENT-DISPUTE-AC-001 standing, evidence access, deadlines, provider states` |
| US-19.9 Race refund, credit and reversal on one settled source: no transition exceeds remaining headroom | PRODUCT-D2-BPA-FINANCE-COLLECTION | BP-PAYMENT-DISPUTE-001 | BP-BLUEPRINT-0269-R03-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-policy-helper.spec.ts::FinanceCollection policy helper BP-BLUEPRINT-0269-R03-AC-001 race refund, credit and reversal on one settled source: no transition` |
| US-19.9 Create an invoice and provider initiation without settled funds | PRODUCT-D2-BPA-FINANCE-COLLECTION | BP-PAYMENT-DISPUTE-001 | BP-BLUEPRINT-0476-R05-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-policy-helper.spec.ts::FinanceCollection policy helper BP-BLUEPRINT-0476-R05-AC-001 create an invoice and provider initiation without settled funds` |
| US-19.6 One intent_id and its idempotency_key binding, exact amount/currency, actor/payer/tenant/resource scope | PRODUCT-D2-BPA-FINANCE-COLLECTION | BP-PAYMENT-INITIATE-001 | BP-PAYMENT-INITIATE-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-policy-helper.spec.ts::FinanceCollection policy helper BP-PAYMENT-INITIATE-AC-001 one intent_id and its idempotency_key binding, exact amount/currency` |
| US-19.6 Race refund/allocation with a late authenticated callback: conserve captured amount by account/currency | PRODUCT-D2-BPA-FINANCE-COLLECTION | BP-PAYMENT-INITIATE-001 | BP-BLUEPRINT-0058-R01-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-policy-helper.spec.ts::FinanceCollection policy helper BP-BLUEPRINT-0058-R01-AC-001 race refund/allocation with a late authenticated callback: conserve` |
| US-19.6 Concurrent initiation against the same obligation cannot reserve more headroom than available | PRODUCT-D2-BPA-FINANCE-COLLECTION | BP-PAYMENT-INITIATE-001 | BP-BLUEPRINT-0261-R01-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-policy-helper.spec.ts::FinanceCollection policy helper BP-BLUEPRINT-0261-R01-AC-001 concurrent initiation against the same obligation cannot reserve more` |
| US-19.6 Changing client amount, callback identity, merchant or currency cannot alter the authorized request | PRODUCT-D2-BPA-FINANCE-COLLECTION | BP-PAYMENT-INITIATE-001 | BP-BLUEPRINT-0262-R01-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-policy-helper.spec.ts::FinanceCollection policy helper BP-BLUEPRINT-0262-R01-AC-001 changing client amount, callback identity, merchant` |
| US-19.6 Drop the initiation response after the provider accepts it: the operation remains indeterminate with reservation | PRODUCT-D2-BPA-FINANCE-COLLECTION | BP-PAYMENT-INITIATE-001 | BP-BLUEPRINT-0263-R01-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-policy-helper.spec.ts::FinanceCollection policy helper BP-BLUEPRINT-0263-R01-AC-001 drop the initiation response after the provider accepts it: the` |
| US-19.6 An award creates neither payment success nor a mutable invoice balance | PRODUCT-D2-BPA-FINANCE-COLLECTION | BP-PAYMENT-INITIATE-001 | BP-BLUEPRINT-0273-R02-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-policy-helper.spec.ts::FinanceCollection policy helper BP-BLUEPRINT-0273-R02-AC-001 an award creates neither payment success nor a mutable invoice balance` |
| US-19.6 An offline draft cannot initiate a charge or display settled/failed provider status | PRODUCT-D2-BPA-FINANCE-COLLECTION | BP-PAYMENT-INITIATE-001 | BP-BLUEPRINT-0319-R01-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-policy-helper.spec.ts::FinanceCollection policy helper BP-BLUEPRINT-0319-R01-AC-001 an offline draft cannot initiate a charge` |
| US-19.6 Deliver an authentic successful callback before initiation response and again after timeout/revocation | PRODUCT-D2-BPA-FINANCE-COLLECTION | BP-PAYMENT-INITIATE-001 | BP-BLUEPRINT-0449-R01-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-policy-helper.spec.ts::FinanceCollection policy helper BP-BLUEPRINT-0449-R01-AC-001 deliver an authentic successful callback before initiation response` |
| US-19.6 Create an invoice and provider initiation without settled funds | PRODUCT-D2-BPA-FINANCE-COLLECTION | BP-PAYMENT-INITIATE-001 | BP-BLUEPRINT-0476-R02-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-policy-helper.spec.ts::FinanceCollection policy helper BP-BLUEPRINT-0476-R02-AC-001 create an invoice and provider initiation without settled funds` |
| US-19.6 Lose provider response for a contribution, then retry and send a manual receipt | PRODUCT-D2-BPA-FINANCE-COLLECTION | BP-PAYMENT-INITIATE-001 | BP-BLUEPRINT-0710-R01-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-policy-helper.spec.ts::FinanceCollection policy helper BP-BLUEPRINT-0710-R01-AC-001 lose provider response for a contribution, then retry` |
| US-19.6 Seed raw card-data and provider-credential canaries across every BrightPath web/native client, log, queue | PRODUCT-D2-BPA-FINANCE-COLLECTION | BP-PAYMENT-INITIATE-001 | BP-BLUEPRINT-0450-FRESH010-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-policy-helper.spec.ts::FinanceCollection policy helper BP-BLUEPRINT-0450-FRESH010-AC-001 seed raw card-data and provider-credential canaries across every` |
| US-19.8 Stable provider identity, retry/timeout, revocation and conflicting evidence never create a new charge | PRODUCT-D2-BPA-FINANCE-COLLECTION | BP-PAYMENT-RECONCILE-001 | BP-PAYMENT-RECONCILE-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-policy-helper.spec.ts::FinanceCollection policy helper BP-PAYMENT-RECONCILE-AC-001 stable provider identity, retry/timeout, revocation` |
| US-19.8 Race refund/allocation with a late authenticated callback: conserve captured amount by account/currency | PRODUCT-D2-BPA-FINANCE-COLLECTION | BP-PAYMENT-RECONCILE-001 | BP-BLUEPRINT-0058-R03-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-policy-helper.spec.ts::FinanceCollection policy helper BP-BLUEPRINT-0058-R03-AC-001 race refund/allocation with a late authenticated callback: conserve` |
| US-19.8 A client redirect/prompt or ambiguous payment cannot mark fee settled or auto-reject application | PRODUCT-D2-BPA-FINANCE-COLLECTION | BP-PAYMENT-RECONCILE-001 | BP-BLUEPRINT-0202-R02-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-policy-helper.spec.ts::FinanceCollection policy helper BP-BLUEPRINT-0202-R02-AC-001 a client redirect/prompt or ambiguous payment cannot mark fee settled` |
| US-19.8 Drop the initiation response after the provider accepts it: the operation remains indeterminate with reservation | PRODUCT-D2-BPA-FINANCE-COLLECTION | BP-PAYMENT-RECONCILE-001 | BP-BLUEPRINT-0263-R02-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-policy-helper.spec.ts::FinanceCollection policy helper BP-BLUEPRINT-0263-R02-AC-001 drop the initiation response after the provider accepts it: the` |
| US-19.8 Exercise callback-before-response, duplicate, reordered, late-success and conflicting-status callbacks | PRODUCT-D2-BPA-FINANCE-COLLECTION | BP-PAYMENT-RECONCILE-001 | BP-BLUEPRINT-0264-R02-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-policy-helper.spec.ts::FinanceCollection policy helper BP-BLUEPRINT-0264-R02-AC-001 exercise callback-before-response, duplicate, reordered` |
| US-19.8 Revoke profile, subscription and role after initiation | PRODUCT-D2-BPA-FINANCE-COLLECTION | BP-PAYMENT-RECONCILE-001 | BP-BLUEPRINT-0266-R02-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-policy-helper.spec.ts::FinanceCollection policy helper BP-BLUEPRINT-0266-R02-AC-001 revoke profile, subscription and role after initiation` |
| US-19.8 An offline draft cannot initiate a charge or display settled/failed provider status | PRODUCT-D2-BPA-FINANCE-COLLECTION | BP-PAYMENT-RECONCILE-001 | BP-BLUEPRINT-0319-R02-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-policy-helper.spec.ts::FinanceCollection policy helper BP-BLUEPRINT-0319-R02-AC-001 an offline draft cannot initiate a charge` |
| US-19.8 Connection loss, malformed proxy response and process death after possible effect all retain the same indeterminate | PRODUCT-D2-BPA-FINANCE-COLLECTION | BP-PAYMENT-RECONCILE-001 | BP-BLUEPRINT-0320-R02-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-policy-helper.spec.ts::FinanceCollection policy helper BP-BLUEPRINT-0320-R02-AC-001 connection loss, malformed proxy response` |
| US-19.8 An SMS, STK/USSD screen or browser redirect cannot mark settlement | PRODUCT-D2-BPA-FINANCE-COLLECTION | BP-PAYMENT-RECONCILE-001 | BP-BLUEPRINT-0344-R03-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-policy-helper.spec.ts::FinanceCollection policy helper BP-BLUEPRINT-0344-R03-AC-001 an sms, stk/ussd screen or browser redirect cannot mark settlement` |
| US-19.8 Crash after callback receipt but before durable reconciliation/acknowledgement | PRODUCT-D2-BPA-FINANCE-COLLECTION | BP-PAYMENT-RECONCILE-001 | BP-BLUEPRINT-0412-R02-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-policy-helper.spec.ts::FinanceCollection policy helper BP-BLUEPRINT-0412-R02-AC-001 crash after callback receipt but before durable` |
| US-19.8 Deliver an authentic successful callback before initiation response and again after timeout/revocation | PRODUCT-D2-BPA-FINANCE-COLLECTION | BP-PAYMENT-RECONCILE-001 | BP-BLUEPRINT-0449-R03-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-policy-helper.spec.ts::FinanceCollection policy helper BP-BLUEPRINT-0449-R03-AC-001 deliver an authentic successful callback before initiation response` |
| US-19.8 Revoke the actor/profile after initiating a possibly completed payment | PRODUCT-D2-BPA-FINANCE-COLLECTION | BP-PAYMENT-RECONCILE-001 | BP-BLUEPRINT-0477-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-policy-helper.spec.ts::FinanceCollection policy helper BP-BLUEPRINT-0477-AC-001 revoke the actor/profile after initiating a possibly completed payment` |
| US-19.8 Lose provider response for a contribution, then retry and send a manual receipt | PRODUCT-D2-BPA-FINANCE-COLLECTION | BP-PAYMENT-RECONCILE-001 | BP-BLUEPRINT-0710-R02-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-policy-helper.spec.ts::FinanceCollection policy helper BP-BLUEPRINT-0710-R02-AC-001 lose provider response for a contribution, then retry` |
| US-19.9 Excess/concurrent refund, stale approval, provider ambiguity, late outcome | PRODUCT-D2-BPA-FINANCE-COLLECTION | BP-PAYMENT-REFUND-001 | BP-PAYMENT-REFUND-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-policy-helper.spec.ts::FinanceCollection policy helper BP-PAYMENT-REFUND-AC-001 excess/concurrent refund, stale approval, provider ambiguity` |
| US-19.9 Race refund/allocation with a late authenticated callback: conserve captured amount by account/currency | PRODUCT-D2-BPA-FINANCE-COLLECTION | BP-PAYMENT-REFUND-001 | BP-BLUEPRINT-0058-R05-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-policy-helper.spec.ts::FinanceCollection policy helper BP-BLUEPRINT-0058-R05-AC-001 race refund/allocation with a late authenticated callback: conserve` |
| US-19.9 Race refund, credit and reversal on one settled source: no transition exceeds remaining headroom | PRODUCT-D2-BPA-FINANCE-COLLECTION | BP-PAYMENT-REFUND-001 | BP-BLUEPRINT-0269-R01-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-policy-helper.spec.ts::FinanceCollection policy helper BP-BLUEPRINT-0269-R01-AC-001 race refund, credit and reversal on one settled source: no transition` |
| US-19.9 Approve inbound collection only and attempt payout, recurring mandate or refund | PRODUCT-D2-BPA-FINANCE-COLLECTION | BP-PAYMENT-REFUND-001 | BP-BLUEPRINT-0450-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-policy-helper.spec.ts::FinanceCollection policy helper BP-BLUEPRINT-0450-AC-001 approve inbound collection only and attempt payout` |
| US-19.9 Create an invoice and provider initiation without settled funds | PRODUCT-D2-BPA-FINANCE-COLLECTION | BP-PAYMENT-REFUND-001 | BP-BLUEPRINT-0476-R04-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-policy-helper.spec.ts::FinanceCollection policy helper BP-BLUEPRINT-0476-R04-AC-001 create an invoice and provider initiation without settled funds` |
| US-19.9 Source settlement, authority, exact amount/currency, concurrent adjustment | PRODUCT-D2-BPA-FINANCE-COLLECTION | BP-PAYMENT-REVERSAL-001 | BP-PAYMENT-REVERSAL-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-policy-helper.spec.ts::FinanceCollection policy helper BP-PAYMENT-REVERSAL-AC-001 source settlement, authority, exact amount/currency` |
| US-19.9 Race refund, credit and reversal on one settled source: no transition exceeds remaining headroom | PRODUCT-D2-BPA-FINANCE-COLLECTION | BP-PAYMENT-REVERSAL-001 | BP-BLUEPRINT-0269-R02-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-policy-helper.spec.ts::FinanceCollection policy helper BP-BLUEPRINT-0269-R02-AC-001 race refund, credit and reversal on one settled source: no transition` |
| US-19.7 Initiation, acceptance, redirect and timeout cannot create a settled fact | PRODUCT-D2-BPA-FINANCE-COLLECTION | BP-PAYMENT-SETTLE-001 | BP-PAYMENT-SETTLE-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-policy-helper.spec.ts::FinanceCollection policy helper BP-PAYMENT-SETTLE-AC-001 initiation, acceptance, redirect and timeout cannot create a settled` |
| US-19.1 Stale version, wrong school/cohort/currency, overlapping applicability | PRODUCT-D3-BPA-FINANCE-COLLECTION | BP-FEE-ITEM-001 | BP-FEE-ITEM-AC-001 | `JEST-CASE backend/src/finance/finance-fee-structures.controller.spec.ts::FinanceCollection D3 server primitive BP-FEE-ITEM-AC-001 stale version, wrong school/cohort/currency` |
| US-19.1 Create two sibling-school policies with differing currency and discount eligibility: draft creation cannot charge a | PRODUCT-D3-BPA-FINANCE-COLLECTION | BP-FEE-ITEM-001 | BP-BLUEPRINT-0250-R01-AC-001 | `JEST-CASE backend/src/finance/finance-fee-structures.controller.spec.ts::FinanceCollection D3 server primitive BP-BLUEPRINT-0250-R01-AC-001 create two sibling-school policies with differing currency` |
| US-19.1 A draft fee cannot issue an invoice | PRODUCT-D3-BPA-FINANCE-COLLECTION | BP-FEE-ITEM-001 | BP-BLUEPRINT-0251-R01-AC-001 | `JEST-CASE backend/src/finance/finance-fee-structures.controller.spec.ts::FinanceCollection D3 server primitive BP-BLUEPRINT-0251-R01-AC-001 a draft fee cannot issue an invoice` |
| US-19.1 A draft with ambiguous cohort, currency, due rule or discount precedence cannot publish or issue obligations | PRODUCT-D3-BPA-FINANCE-COLLECTION | BP-FEE-POLICY-DRAFT-001 | BP-FEE-POLICY-DRAFT-AC-001 | `JEST-CASE backend/src/finance/dto/create-fee-structure.dto.spec.ts::FinanceCollection D3 server primitive BP-FEE-POLICY-DRAFT-AC-001 a draft with ambiguous cohort, currency, due rule` |
| US-19.2 Concurrent publication freezes one exact version | PRODUCT-D3-BPA-FINANCE-COLLECTION | BP-FEE-POLICY-PUBLISH-001 | BP-FEE-POLICY-PUBLISH-AC-001 | `JEST-CASE backend/src/finance/dto/update-fee-structure.dto.spec.ts::FinanceCollection D3 server primitive BP-FEE-POLICY-PUBLISH-AC-001 concurrent publication freezes one exact version` |
| US-19.10 Across a school timezone boundary, disputed or indeterminate value cannot trigger an unapproved penalty | PRODUCT-D3-BPA-FINANCE-COLLECTION | BP-FINANCE-DUE-POLICY-001 | BP-FINANCE-DUE-POLICY-AC-001 | `JEST-CASE backend/src/finance/finance-fee-reminders.controller.spec.ts::FinanceCollection D3 server primitive BP-FINANCE-DUE-POLICY-AC-001 across a school timezone boundary, disputed` |
| US-19.5 Excess/cross-currency/cross-payer credit, concurrent allocation, reversal | PRODUCT-D3-BPA-FINANCE-COLLECTION | BP-INVOICE-CREDIT-001 | BP-INVOICE-CREDIT-AC-001 | `JEST-CASE backend/src/finance/credit-note-redemption.controller.spec.ts::FinanceCollection D3 server primitive BP-INVOICE-CREDIT-AC-001 excess/cross-currency/cross-payer credit, concurrent allocation` |
| US-19.5 Correct a fee after an invoice is issued and partly settled: issue a linked credit/superseding fact | PRODUCT-D3-BPA-FINANCE-COLLECTION | BP-INVOICE-CREDIT-001 | BP-BLUEPRINT-0256-R01-AC-001 | `JEST-CASE backend/src/finance/credit-note-redemption.controller.spec.ts::FinanceCollection D3 server primitive BP-BLUEPRINT-0256-R01-AC-001 correct a fee after an invoice is issued` |
| US-19.5 Race refund, credit and reversal on one settled source: no transition exceeds remaining headroom | PRODUCT-D3-BPA-FINANCE-COLLECTION | BP-INVOICE-CREDIT-001 | BP-BLUEPRINT-0269-R04-AC-001 | `JEST-CASE backend/src/finance/credit-note-redemption.controller.spec.ts::FinanceCollection D3 server primitive BP-BLUEPRINT-0269-R04-AC-001 race refund, credit and reversal on one settled source: no transition` |
| US-19.3 Concurrency, replay, changed membership/rule, partial batch and lost response yield one exact obligation per operation | PRODUCT-D3-BPA-FINANCE-COLLECTION | BP-INVOICE-ISSUE-001 | BP-INVOICE-ISSUE-AC-001 | `JEST-CASE backend/src/finance/finance-invoices.controller.spec.ts::FinanceCollection D3 server primitive BP-INVOICE-ISSUE-AC-001 concurrency, replay, changed membership/rule, partial batch` |
| US-19.3 A client redirect/prompt or ambiguous payment cannot mark fee settled or auto-reject application | PRODUCT-D3-BPA-FINANCE-COLLECTION | BP-INVOICE-ISSUE-001 | BP-BLUEPRINT-0202-R01-AC-001 | `JEST-CASE backend/src/finance/finance-invoices.controller.spec.ts::FinanceCollection D3 server primitive BP-BLUEPRINT-0202-R01-AC-001 a client redirect/prompt or ambiguous payment cannot mark fee settled` |
| US-19.3 A draft fee cannot issue an invoice | PRODUCT-D3-BPA-FINANCE-COLLECTION | BP-INVOICE-ISSUE-001 | BP-BLUEPRINT-0251-R02-AC-001 | `JEST-CASE backend/src/finance/finance-invoices.controller.spec.ts::FinanceCollection D3 server primitive BP-BLUEPRINT-0251-R02-AC-001 a draft fee cannot issue an invoice` |
| US-19.3 Change enrollment after cohort capture: existing batch preserves its cohort | PRODUCT-D3-BPA-FINANCE-COLLECTION | BP-INVOICE-ISSUE-001 | BP-BLUEPRINT-0252-R01-AC-001 | `JEST-CASE backend/src/finance/finance-invoices.controller.spec.ts::FinanceCollection D3 server primitive BP-BLUEPRINT-0252-R01-AC-001 change enrollment after cohort capture: existing batch preserves its` |
| US-19.3 Missing currency, duplicate payer linkage and stale enrollment each produce a visible per-item refusal | PRODUCT-D3-BPA-FINANCE-COLLECTION | BP-INVOICE-ISSUE-001 | BP-BLUEPRINT-0253-R01-AC-001 | `JEST-CASE backend/src/finance/finance-invoices.controller.spec.ts::FinanceCollection D3 server primitive BP-BLUEPRINT-0253-R01-AC-001 missing currency, duplicate payer linkage` |
| US-19.3 Kill the worker after one invoice commits but before acknowledgement | PRODUCT-D3-BPA-FINANCE-COLLECTION | BP-INVOICE-ISSUE-001 | BP-BLUEPRINT-0254-R01-AC-001 | `JEST-CASE backend/src/finance/finance-invoices.controller.spec.ts::FinanceCollection D3 server primitive BP-BLUEPRINT-0254-R01-AC-001 kill the worker after one invoice commits but before acknowledgement` |
| US-19.3 A document names its exact committed invoice version | PRODUCT-D3-BPA-FINANCE-COLLECTION | BP-INVOICE-ISSUE-001 | BP-BLUEPRINT-0255-R01-AC-001 | `JEST-CASE backend/src/finance/finance-invoices.controller.spec.ts::FinanceCollection D3 server primitive BP-BLUEPRINT-0255-R01-AC-001 a document names its exact committed invoice version` |
| US-19.3 Create an invoice and provider initiation without settled funds | PRODUCT-D3-BPA-FINANCE-COLLECTION | BP-INVOICE-ISSUE-001 | BP-BLUEPRINT-0476-R01-AC-001 | `JEST-CASE backend/src/finance/finance-invoices.controller.spec.ts::FinanceCollection D3 server primitive BP-BLUEPRINT-0476-R01-AC-001 create an invoice and provider initiation without settled funds` |
| US-19.5 A waiver cannot impersonate cash/provider settlement or reuse credit/refund authority | PRODUCT-D3-BPA-FINANCE-COLLECTION | BP-INVOICE-WAIVER-001 | BP-INVOICE-WAIVER-AC-001 | `JEST-CASE backend/src/finance/finance-invoice-actions.controller.spec.ts::FinanceCollection D3 server primitive BP-INVOICE-WAIVER-AC-001 a waiver cannot impersonate cash/provider settlement` |
| US-19.10 A shared-device low-literacy payer sees exact fees/currency and safe alternatives | PRODUCT-D3-BPA-FINANCE-COLLECTION | BP-PAYMENT-ACCESSIBLE-UX-001 | BP-PAYMENT-ACCESSIBLE-UX-AC-001 | `JEST-CASE backend/src/finance/finance-payer-payments.controller.spec.ts::FinanceCollection D3 server primitive BP-PAYMENT-ACCESSIBLE-UX-AC-001 a shared-device low-literacy payer sees exact fees/currency` |
| US-19.4 Concurrent/partial allocation, wrong learner/payer/currency, excess amount and correction conserve total captured | PRODUCT-D3-BPA-FINANCE-COLLECTION | BP-PAYMENT-ALLOCATE-001 | BP-PAYMENT-ALLOCATE-AC-001 | `JEST-CASE backend/src/finance/finance-reconciliation.controller.spec.ts::FinanceCollection D3 server primitive BP-PAYMENT-ALLOCATE-AC-001 concurrent/partial allocation, wrong learner/payer/currency` |
| US-19.4 Race refund/allocation with a late authenticated callback: conserve captured amount by account/currency | PRODUCT-D3-BPA-FINANCE-COLLECTION | BP-PAYMENT-ALLOCATE-001 | BP-BLUEPRINT-0058-R04-AC-001 | `JEST-CASE backend/src/finance/finance-reconciliation.controller.spec.ts::FinanceCollection D3 server primitive BP-BLUEPRINT-0058-R04-AC-001 race refund/allocation with a late authenticated callback: conserve` |
| US-19.4 Two concurrent submissions reuse the same bank reference and two corrections compete for remaining value: at most one | PRODUCT-D3-BPA-FINANCE-COLLECTION | BP-PAYMENT-ALLOCATE-001 | BP-BLUEPRINT-0259-R02-AC-001 | `JEST-CASE backend/src/finance/finance-reconciliation.controller.spec.ts::FinanceCollection D3 server primitive BP-BLUEPRINT-0259-R02-AC-001 two concurrent submissions reuse the same bank reference` |
| US-19.4 Concurrent initiation against the same obligation cannot reserve more headroom than available | PRODUCT-D3-BPA-FINANCE-COLLECTION | BP-PAYMENT-ALLOCATE-001 | BP-BLUEPRINT-0261-R02-AC-001 | `JEST-CASE backend/src/finance/finance-reconciliation.controller.spec.ts::FinanceCollection D3 server primitive BP-BLUEPRINT-0261-R02-AC-001 concurrent initiation against the same obligation cannot reserve more` |
| US-19.4 Concurrent allocations racing on settlement and obligation both conserve exact value | PRODUCT-D3-BPA-FINANCE-COLLECTION | BP-PAYMENT-ALLOCATE-001 | BP-BLUEPRINT-0265-R01-AC-001 | `JEST-CASE backend/src/finance/finance-reconciliation.controller.spec.ts::FinanceCollection D3 server primitive BP-BLUEPRINT-0265-R01-AC-001 concurrent allocations racing on settlement` |
| US-19.4 Without an approved allocation policy, settled value stays visibly unallocated | PRODUCT-D3-BPA-FINANCE-COLLECTION | BP-PAYMENT-ALLOCATE-001 | BP-BLUEPRINT-0268-R01-AC-001 | `JEST-CASE backend/src/finance/finance-reconciliation.controller.spec.ts::FinanceCollection D3 server primitive BP-BLUEPRINT-0268-R01-AC-001 without an approved allocation policy` |
| US-19.4 Create an invoice and provider initiation without settled funds | PRODUCT-D3-BPA-FINANCE-COLLECTION | BP-PAYMENT-ALLOCATE-001 | BP-BLUEPRINT-0476-R03-AC-001 | `JEST-CASE backend/src/finance/finance-reconciliation.controller.spec.ts::FinanceCollection D3 server primitive BP-BLUEPRINT-0476-R03-AC-001 create an invoice and provider initiation without settled funds` |
| US-19.7 Wrong merchant/environment/tenant, forged/replayed/late/out-of-order callback, reused provider ID | PRODUCT-D3-BPA-FINANCE-COLLECTION | BP-PAYMENT-CALLBACK-001 | BP-PAYMENT-CALLBACK-AC-001 | `JEST-CASE backend/src/finance/mobile-money-settlement.controller.spec.ts::FinanceCollection D3 server primitive BP-PAYMENT-CALLBACK-AC-001 wrong merchant/environment/tenant, forged/replayed/late/out-of-order` |
| US-19.7 Race refund/allocation with a late authenticated callback: conserve captured amount by account/currency | PRODUCT-D3-BPA-FINANCE-COLLECTION | BP-PAYMENT-CALLBACK-001 | BP-BLUEPRINT-0058-R02-AC-001 | `JEST-CASE backend/src/finance/mobile-money-settlement.controller.spec.ts::FinanceCollection D3 server primitive BP-BLUEPRINT-0058-R02-AC-001 race refund/allocation with a late authenticated callback: conserve` |
| US-19.7 Mark a webhook public and submit forged/replayed wrong-merchant callback: provider authentication | PRODUCT-D3-BPA-FINANCE-COLLECTION | BP-PAYMENT-CALLBACK-001 | BP-BLUEPRINT-0141-R01-AC-001 | `JEST-CASE backend/src/finance/mobile-money-settlement.controller.spec.ts::FinanceCollection D3 server primitive BP-BLUEPRINT-0141-R01-AC-001 mark a webhook public and submit forged/replayed wrong-merchant` |
| US-19.7 Exercise callback-before-response, duplicate, reordered, late-success and conflicting-status callbacks | PRODUCT-D3-BPA-FINANCE-COLLECTION | BP-PAYMENT-CALLBACK-001 | BP-BLUEPRINT-0264-R01-AC-001 | `JEST-CASE backend/src/finance/mobile-money-settlement.controller.spec.ts::FinanceCollection D3 server primitive BP-BLUEPRINT-0264-R01-AC-001 exercise callback-before-response, duplicate, reordered` |
| US-19.7 An SMS, STK/USSD screen or browser redirect cannot mark settlement | PRODUCT-D3-BPA-FINANCE-COLLECTION | BP-PAYMENT-CALLBACK-001 | BP-BLUEPRINT-0344-R02-AC-001 | `JEST-CASE backend/src/finance/mobile-money-settlement.controller.spec.ts::FinanceCollection D3 server primitive BP-BLUEPRINT-0344-R02-AC-001 an sms, stk/ussd screen or browser redirect cannot mark settlement` |
| US-19.7 Change raw callback bytes, account routing, timestamp or nonce while retaining the signature | PRODUCT-D3-BPA-FINANCE-COLLECTION | BP-PAYMENT-CALLBACK-001 | BP-BLUEPRINT-0411-AC-001 | `JEST-CASE backend/src/finance/mobile-money-settlement.controller.spec.ts::FinanceCollection D3 server primitive BP-BLUEPRINT-0411-AC-001 change raw callback bytes, account routing, timestamp` |
| US-19.7 Crash after callback receipt but before durable reconciliation/acknowledgement | PRODUCT-D3-BPA-FINANCE-COLLECTION | BP-PAYMENT-CALLBACK-001 | BP-BLUEPRINT-0412-R01-AC-001 | `JEST-CASE backend/src/finance/mobile-money-settlement.controller.spec.ts::FinanceCollection D3 server primitive BP-BLUEPRINT-0412-R01-AC-001 crash after callback receipt but before durable` |
| US-19.7 Deliver an authentic successful callback before initiation response and again after timeout/revocation | PRODUCT-D3-BPA-FINANCE-COLLECTION | BP-PAYMENT-CALLBACK-001 | BP-BLUEPRINT-0449-R02-AC-001 | `JEST-CASE backend/src/finance/mobile-money-settlement.controller.spec.ts::FinanceCollection D3 server primitive BP-BLUEPRINT-0449-R02-AC-001 deliver an authentic successful callback before initiation response` |
| US-19.9 Standing, evidence access, deadlines, provider states, provisional treatment, notice/appeal | PRODUCT-D3-BPA-FINANCE-COLLECTION | BP-PAYMENT-DISPUTE-001 | BP-PAYMENT-DISPUTE-AC-001 | `JEST-CASE backend/src/finance/finance-reconciliation-candidates.controller.spec.ts::FinanceCollection D3 server primitive BP-PAYMENT-DISPUTE-AC-001 standing, evidence access, deadlines, provider states` |
| US-19.9 Race refund, credit and reversal on one settled source: no transition exceeds remaining headroom | PRODUCT-D3-BPA-FINANCE-COLLECTION | BP-PAYMENT-DISPUTE-001 | BP-BLUEPRINT-0269-R03-AC-001 | `JEST-CASE backend/src/finance/finance-reconciliation-candidates.controller.spec.ts::FinanceCollection D3 server primitive BP-BLUEPRINT-0269-R03-AC-001 race refund, credit and reversal on one settled source: no transition` |
| US-19.9 Create an invoice and provider initiation without settled funds | PRODUCT-D3-BPA-FINANCE-COLLECTION | BP-PAYMENT-DISPUTE-001 | BP-BLUEPRINT-0476-R05-AC-001 | `JEST-CASE backend/src/finance/finance-reconciliation-candidates.controller.spec.ts::FinanceCollection D3 server primitive BP-BLUEPRINT-0476-R05-AC-001 create an invoice and provider initiation without settled funds` |
| US-19.6 One intent_id and its idempotency_key binding, exact amount/currency, actor/payer/tenant/resource scope | PRODUCT-D3-BPA-FINANCE-COLLECTION | BP-PAYMENT-INITIATE-001 | BP-PAYMENT-INITIATE-AC-001 | `JEST-CASE backend/src/finance/finance-gateway-payments.controller.spec.ts::FinanceCollection D3 server primitive BP-PAYMENT-INITIATE-AC-001 one intent_id and its idempotency_key binding, exact amount/currency` |
| US-19.6 Race refund/allocation with a late authenticated callback: conserve captured amount by account/currency | PRODUCT-D3-BPA-FINANCE-COLLECTION | BP-PAYMENT-INITIATE-001 | BP-BLUEPRINT-0058-R01-AC-001 | `JEST-CASE backend/src/finance/finance-gateway-payments.controller.spec.ts::FinanceCollection D3 server primitive BP-BLUEPRINT-0058-R01-AC-001 race refund/allocation with a late authenticated callback: conserve` |
| US-19.6 Concurrent initiation against the same obligation cannot reserve more headroom than available | PRODUCT-D3-BPA-FINANCE-COLLECTION | BP-PAYMENT-INITIATE-001 | BP-BLUEPRINT-0261-R01-AC-001 | `JEST-CASE backend/src/finance/finance-gateway-payments.controller.spec.ts::FinanceCollection D3 server primitive BP-BLUEPRINT-0261-R01-AC-001 concurrent initiation against the same obligation cannot reserve more` |
| US-19.6 Changing client amount, callback identity, merchant or currency cannot alter the authorized request | PRODUCT-D3-BPA-FINANCE-COLLECTION | BP-PAYMENT-INITIATE-001 | BP-BLUEPRINT-0262-R01-AC-001 | `JEST-CASE backend/src/finance/finance-gateway-payments.controller.spec.ts::FinanceCollection D3 server primitive BP-BLUEPRINT-0262-R01-AC-001 changing client amount, callback identity, merchant` |
| US-19.6 Drop the initiation response after the provider accepts it: the operation remains indeterminate with reservation | PRODUCT-D3-BPA-FINANCE-COLLECTION | BP-PAYMENT-INITIATE-001 | BP-BLUEPRINT-0263-R01-AC-001 | `JEST-CASE backend/src/finance/finance-gateway-payments.controller.spec.ts::FinanceCollection D3 server primitive BP-BLUEPRINT-0263-R01-AC-001 drop the initiation response after the provider accepts it: the` |
| US-19.6 An award creates neither payment success nor a mutable invoice balance | PRODUCT-D3-BPA-FINANCE-COLLECTION | BP-PAYMENT-INITIATE-001 | BP-BLUEPRINT-0273-R02-AC-001 | `JEST-CASE backend/src/finance/finance-gateway-payments.controller.spec.ts::FinanceCollection D3 server primitive BP-BLUEPRINT-0273-R02-AC-001 an award creates neither payment success nor a mutable invoice balance` |
| US-19.6 An offline draft cannot initiate a charge or display settled/failed provider status | PRODUCT-D3-BPA-FINANCE-COLLECTION | BP-PAYMENT-INITIATE-001 | BP-BLUEPRINT-0319-R01-AC-001 | `JEST-CASE backend/src/finance/finance-gateway-payments.controller.spec.ts::FinanceCollection D3 server primitive BP-BLUEPRINT-0319-R01-AC-001 an offline draft cannot initiate a charge` |
| US-19.6 Deliver an authentic successful callback before initiation response and again after timeout/revocation | PRODUCT-D3-BPA-FINANCE-COLLECTION | BP-PAYMENT-INITIATE-001 | BP-BLUEPRINT-0449-R01-AC-001 | `JEST-CASE backend/src/finance/finance-gateway-payments.controller.spec.ts::FinanceCollection D3 server primitive BP-BLUEPRINT-0449-R01-AC-001 deliver an authentic successful callback before initiation response` |
| US-19.6 Create an invoice and provider initiation without settled funds | PRODUCT-D3-BPA-FINANCE-COLLECTION | BP-PAYMENT-INITIATE-001 | BP-BLUEPRINT-0476-R02-AC-001 | `JEST-CASE backend/src/finance/finance-gateway-payments.controller.spec.ts::FinanceCollection D3 server primitive BP-BLUEPRINT-0476-R02-AC-001 create an invoice and provider initiation without settled funds` |
| US-19.6 Lose provider response for a contribution, then retry and send a manual receipt | PRODUCT-D3-BPA-FINANCE-COLLECTION | BP-PAYMENT-INITIATE-001 | BP-BLUEPRINT-0710-R01-AC-001 | `JEST-CASE backend/src/finance/finance-gateway-payments.controller.spec.ts::FinanceCollection D3 server primitive BP-BLUEPRINT-0710-R01-AC-001 lose provider response for a contribution, then retry` |
| US-19.6 Seed raw card-data and provider-credential canaries across every BrightPath web/native client, log, queue | PRODUCT-D3-BPA-FINANCE-COLLECTION | BP-PAYMENT-INITIATE-001 | BP-BLUEPRINT-0450-FRESH010-AC-001 | `JEST-CASE backend/src/finance/finance-gateway-payments.controller.spec.ts::FinanceCollection D3 server primitive BP-BLUEPRINT-0450-FRESH010-AC-001 seed raw card-data and provider-credential canaries across every` |
| US-19.8 Stable provider identity, retry/timeout, revocation and conflicting evidence never create a new charge | PRODUCT-D3-BPA-FINANCE-COLLECTION | BP-PAYMENT-RECONCILE-001 | BP-PAYMENT-RECONCILE-AC-001 | `JEST-CASE backend/src/finance/finance-reconciliation.controller.spec.ts::FinanceCollection D3 server primitive BP-PAYMENT-RECONCILE-AC-001 stable provider identity, retry/timeout, revocation` |
| US-19.8 Race refund/allocation with a late authenticated callback: conserve captured amount by account/currency | PRODUCT-D3-BPA-FINANCE-COLLECTION | BP-PAYMENT-RECONCILE-001 | BP-BLUEPRINT-0058-R03-AC-001 | `JEST-CASE backend/src/finance/finance-reconciliation.controller.spec.ts::FinanceCollection D3 server primitive BP-BLUEPRINT-0058-R03-AC-001 race refund/allocation with a late authenticated callback: conserve` |
| US-19.8 A client redirect/prompt or ambiguous payment cannot mark fee settled or auto-reject application | PRODUCT-D3-BPA-FINANCE-COLLECTION | BP-PAYMENT-RECONCILE-001 | BP-BLUEPRINT-0202-R02-AC-001 | `JEST-CASE backend/src/finance/finance-reconciliation.controller.spec.ts::FinanceCollection D3 server primitive BP-BLUEPRINT-0202-R02-AC-001 a client redirect/prompt or ambiguous payment cannot mark fee settled` |
| US-19.8 Drop the initiation response after the provider accepts it: the operation remains indeterminate with reservation | PRODUCT-D3-BPA-FINANCE-COLLECTION | BP-PAYMENT-RECONCILE-001 | BP-BLUEPRINT-0263-R02-AC-001 | `JEST-CASE backend/src/finance/finance-reconciliation.controller.spec.ts::FinanceCollection D3 server primitive BP-BLUEPRINT-0263-R02-AC-001 drop the initiation response after the provider accepts it: the` |
| US-19.8 Exercise callback-before-response, duplicate, reordered, late-success and conflicting-status callbacks | PRODUCT-D3-BPA-FINANCE-COLLECTION | BP-PAYMENT-RECONCILE-001 | BP-BLUEPRINT-0264-R02-AC-001 | `JEST-CASE backend/src/finance/finance-reconciliation.controller.spec.ts::FinanceCollection D3 server primitive BP-BLUEPRINT-0264-R02-AC-001 exercise callback-before-response, duplicate, reordered` |
| US-19.8 Revoke profile, subscription and role after initiation | PRODUCT-D3-BPA-FINANCE-COLLECTION | BP-PAYMENT-RECONCILE-001 | BP-BLUEPRINT-0266-R02-AC-001 | `JEST-CASE backend/src/finance/finance-reconciliation.controller.spec.ts::FinanceCollection D3 server primitive BP-BLUEPRINT-0266-R02-AC-001 revoke profile, subscription and role after initiation` |
| US-19.8 An offline draft cannot initiate a charge or display settled/failed provider status | PRODUCT-D3-BPA-FINANCE-COLLECTION | BP-PAYMENT-RECONCILE-001 | BP-BLUEPRINT-0319-R02-AC-001 | `JEST-CASE backend/src/finance/finance-reconciliation.controller.spec.ts::FinanceCollection D3 server primitive BP-BLUEPRINT-0319-R02-AC-001 an offline draft cannot initiate a charge` |
| US-19.8 Connection loss, malformed proxy response and process death after possible effect all retain the same indeterminate | PRODUCT-D3-BPA-FINANCE-COLLECTION | BP-PAYMENT-RECONCILE-001 | BP-BLUEPRINT-0320-R02-AC-001 | `JEST-CASE backend/src/finance/finance-reconciliation.controller.spec.ts::FinanceCollection D3 server primitive BP-BLUEPRINT-0320-R02-AC-001 connection loss, malformed proxy response` |
| US-19.8 An SMS, STK/USSD screen or browser redirect cannot mark settlement | PRODUCT-D3-BPA-FINANCE-COLLECTION | BP-PAYMENT-RECONCILE-001 | BP-BLUEPRINT-0344-R03-AC-001 | `JEST-CASE backend/src/finance/finance-reconciliation.controller.spec.ts::FinanceCollection D3 server primitive BP-BLUEPRINT-0344-R03-AC-001 an sms, stk/ussd screen or browser redirect cannot mark settlement` |
| US-19.8 Crash after callback receipt but before durable reconciliation/acknowledgement | PRODUCT-D3-BPA-FINANCE-COLLECTION | BP-PAYMENT-RECONCILE-001 | BP-BLUEPRINT-0412-R02-AC-001 | `JEST-CASE backend/src/finance/finance-reconciliation.controller.spec.ts::FinanceCollection D3 server primitive BP-BLUEPRINT-0412-R02-AC-001 crash after callback receipt but before durable` |
| US-19.8 Deliver an authentic successful callback before initiation response and again after timeout/revocation | PRODUCT-D3-BPA-FINANCE-COLLECTION | BP-PAYMENT-RECONCILE-001 | BP-BLUEPRINT-0449-R03-AC-001 | `JEST-CASE backend/src/finance/finance-reconciliation.controller.spec.ts::FinanceCollection D3 server primitive BP-BLUEPRINT-0449-R03-AC-001 deliver an authentic successful callback before initiation response` |
| US-19.8 Revoke the actor/profile after initiating a possibly completed payment | PRODUCT-D3-BPA-FINANCE-COLLECTION | BP-PAYMENT-RECONCILE-001 | BP-BLUEPRINT-0477-AC-001 | `JEST-CASE backend/src/finance/finance-reconciliation.controller.spec.ts::FinanceCollection D3 server primitive BP-BLUEPRINT-0477-AC-001 revoke the actor/profile after initiating a possibly completed payment` |
| US-19.8 Lose provider response for a contribution, then retry and send a manual receipt | PRODUCT-D3-BPA-FINANCE-COLLECTION | BP-PAYMENT-RECONCILE-001 | BP-BLUEPRINT-0710-R02-AC-001 | `JEST-CASE backend/src/finance/finance-reconciliation.controller.spec.ts::FinanceCollection D3 server primitive BP-BLUEPRINT-0710-R02-AC-001 lose provider response for a contribution, then retry` |
| US-19.9 Excess/concurrent refund, stale approval, provider ambiguity, late outcome | PRODUCT-D3-BPA-FINANCE-COLLECTION | BP-PAYMENT-REFUND-001 | BP-PAYMENT-REFUND-AC-001 | `JEST-CASE backend/src/finance/refund-exact-money.spec.ts::FinanceCollection D3 server primitive BP-PAYMENT-REFUND-AC-001 excess/concurrent refund, stale approval, provider ambiguity` |
| US-19.9 Race refund/allocation with a late authenticated callback: conserve captured amount by account/currency | PRODUCT-D3-BPA-FINANCE-COLLECTION | BP-PAYMENT-REFUND-001 | BP-BLUEPRINT-0058-R05-AC-001 | `JEST-CASE backend/src/finance/refund-exact-money.spec.ts::FinanceCollection D3 server primitive BP-BLUEPRINT-0058-R05-AC-001 race refund/allocation with a late authenticated callback: conserve` |
| US-19.9 Race refund, credit and reversal on one settled source: no transition exceeds remaining headroom | PRODUCT-D3-BPA-FINANCE-COLLECTION | BP-PAYMENT-REFUND-001 | BP-BLUEPRINT-0269-R01-AC-001 | `JEST-CASE backend/src/finance/refund-exact-money.spec.ts::FinanceCollection D3 server primitive BP-BLUEPRINT-0269-R01-AC-001 race refund, credit and reversal on one settled source: no transition` |
| US-19.9 Approve inbound collection only and attempt payout, recurring mandate or refund | PRODUCT-D3-BPA-FINANCE-COLLECTION | BP-PAYMENT-REFUND-001 | BP-BLUEPRINT-0450-AC-001 | `JEST-CASE backend/src/finance/refund-exact-money.spec.ts::FinanceCollection D3 server primitive BP-BLUEPRINT-0450-AC-001 approve inbound collection only and attempt payout` |
| US-19.9 Create an invoice and provider initiation without settled funds | PRODUCT-D3-BPA-FINANCE-COLLECTION | BP-PAYMENT-REFUND-001 | BP-BLUEPRINT-0476-R04-AC-001 | `JEST-CASE backend/src/finance/refund-exact-money.spec.ts::FinanceCollection D3 server primitive BP-BLUEPRINT-0476-R04-AC-001 create an invoice and provider initiation without settled funds` |
| US-19.9 Source settlement, authority, exact amount/currency, concurrent adjustment | PRODUCT-D3-BPA-FINANCE-COLLECTION | BP-PAYMENT-REVERSAL-001 | BP-PAYMENT-REVERSAL-AC-001 | `JEST-CASE backend/src/finance/payment-installment-reversal.helper.spec.ts::FinanceCollection D3 server primitive BP-PAYMENT-REVERSAL-AC-001 source settlement, authority, exact amount/currency` |
| US-19.9 Race refund, credit and reversal on one settled source: no transition exceeds remaining headroom | PRODUCT-D3-BPA-FINANCE-COLLECTION | BP-PAYMENT-REVERSAL-001 | BP-BLUEPRINT-0269-R02-AC-001 | `JEST-CASE backend/src/finance/payment-installment-reversal.helper.spec.ts::FinanceCollection D3 server primitive BP-BLUEPRINT-0269-R02-AC-001 race refund, credit and reversal on one settled source: no transition` |
| US-19.7 Initiation, acceptance, redirect and timeout cannot create a settled fact | PRODUCT-D3-BPA-FINANCE-COLLECTION | BP-PAYMENT-SETTLE-001 | BP-PAYMENT-SETTLE-AC-001 | `JEST-CASE backend/src/finance/stripe-settlement.controller.spec.ts::FinanceCollection D3 server primitive BP-PAYMENT-SETTLE-AC-001 initiation, acceptance, redirect and timeout cannot create a settled` |
| US-19.1 Stale version, wrong school/cohort/currency, overlapping applicability | PRODUCT-D4-BPA-FINANCE-COLLECTION | BP-FEE-ITEM-001 | BP-FEE-ITEM-AC-001 | `JEST-CASE backend/src/finance/fee-structures.service.spec.ts::FinanceCollection D4 joined journey BP-FEE-ITEM-AC-001 stale version, wrong school/cohort/currency` |
| US-19.1 Create two sibling-school policies with differing currency and discount eligibility: draft creation cannot charge a | PRODUCT-D4-BPA-FINANCE-COLLECTION | BP-FEE-ITEM-001 | BP-BLUEPRINT-0250-R01-AC-001 | `JEST-CASE backend/src/finance/fee-structures.service.spec.ts::FinanceCollection D4 joined journey BP-BLUEPRINT-0250-R01-AC-001 create two sibling-school policies with differing currency` |
| US-19.1 A draft fee cannot issue an invoice | PRODUCT-D4-BPA-FINANCE-COLLECTION | BP-FEE-ITEM-001 | BP-BLUEPRINT-0251-R01-AC-001 | `JEST-CASE backend/src/finance/fee-structures.service.spec.ts::FinanceCollection D4 joined journey BP-BLUEPRINT-0251-R01-AC-001 a draft fee cannot issue an invoice` |
| US-19.1 A draft with ambiguous cohort, currency, due rule or discount precedence cannot publish or issue obligations | PRODUCT-D4-BPA-FINANCE-COLLECTION | BP-FEE-POLICY-DRAFT-001 | BP-FEE-POLICY-DRAFT-AC-001 | `JEST-CASE backend/src/finance/fee-structures.service.spec.ts::FinanceCollection D4 joined journey BP-FEE-POLICY-DRAFT-AC-001 a draft with ambiguous cohort, currency, due rule` |
| US-19.2 Concurrent publication freezes one exact version | PRODUCT-D4-BPA-FINANCE-COLLECTION | BP-FEE-POLICY-PUBLISH-001 | BP-FEE-POLICY-PUBLISH-AC-001 | `JEST-CASE backend/src/finance/fee-structures.service.spec.ts::FinanceCollection D4 joined journey BP-FEE-POLICY-PUBLISH-AC-001 concurrent publication freezes one exact version` |
| US-19.10 Across a school timezone boundary, disputed or indeterminate value cannot trigger an unapproved penalty | PRODUCT-D4-BPA-FINANCE-COLLECTION | BP-FINANCE-DUE-POLICY-001 | BP-FINANCE-DUE-POLICY-AC-001 | `JEST-CASE backend/src/finance/finance-fee-reminders.service.spec.ts::FinanceCollection D4 joined journey BP-FINANCE-DUE-POLICY-AC-001 across a school timezone boundary, disputed` |
| US-19.5 Excess/cross-currency/cross-payer credit, concurrent allocation, reversal | PRODUCT-D4-BPA-FINANCE-COLLECTION | BP-INVOICE-CREDIT-001 | BP-INVOICE-CREDIT-AC-001 | `JEST-CASE backend/src/finance/credit-note-apply.helper.spec.ts::FinanceCollection D4 joined journey BP-INVOICE-CREDIT-AC-001 excess/cross-currency/cross-payer credit, concurrent allocation` |
| US-19.5 Correct a fee after an invoice is issued and partly settled: issue a linked credit/superseding fact | PRODUCT-D4-BPA-FINANCE-COLLECTION | BP-INVOICE-CREDIT-001 | BP-BLUEPRINT-0256-R01-AC-001 | `JEST-CASE backend/src/finance/credit-note-apply.helper.spec.ts::FinanceCollection D4 joined journey BP-BLUEPRINT-0256-R01-AC-001 correct a fee after an invoice is issued` |
| US-19.5 Race refund, credit and reversal on one settled source: no transition exceeds remaining headroom | PRODUCT-D4-BPA-FINANCE-COLLECTION | BP-INVOICE-CREDIT-001 | BP-BLUEPRINT-0269-R04-AC-001 | `JEST-CASE backend/src/finance/credit-note-apply.helper.spec.ts::FinanceCollection D4 joined journey BP-BLUEPRINT-0269-R04-AC-001 race refund, credit and reversal on one settled source: no transition` |
| US-19.3 Concurrency, replay, changed membership/rule, partial batch and lost response yield one exact obligation per operation | PRODUCT-D4-BPA-FINANCE-COLLECTION | BP-INVOICE-ISSUE-001 | BP-INVOICE-ISSUE-AC-001 | `JEST-CASE backend/src/finance/bulk-invoice-idempotency.helper.spec.ts::FinanceCollection D4 joined journey BP-INVOICE-ISSUE-AC-001 concurrency, replay, changed membership/rule, partial batch` |
| US-19.3 A client redirect/prompt or ambiguous payment cannot mark fee settled or auto-reject application | PRODUCT-D4-BPA-FINANCE-COLLECTION | BP-INVOICE-ISSUE-001 | BP-BLUEPRINT-0202-R01-AC-001 | `JEST-CASE backend/src/finance/bulk-invoice-idempotency.helper.spec.ts::FinanceCollection D4 joined journey BP-BLUEPRINT-0202-R01-AC-001 a client redirect/prompt or ambiguous payment cannot mark fee settled` |
| US-19.3 A draft fee cannot issue an invoice | PRODUCT-D4-BPA-FINANCE-COLLECTION | BP-INVOICE-ISSUE-001 | BP-BLUEPRINT-0251-R02-AC-001 | `JEST-CASE backend/src/finance/bulk-invoice-idempotency.helper.spec.ts::FinanceCollection D4 joined journey BP-BLUEPRINT-0251-R02-AC-001 a draft fee cannot issue an invoice` |
| US-19.3 Change enrollment after cohort capture: existing batch preserves its cohort | PRODUCT-D4-BPA-FINANCE-COLLECTION | BP-INVOICE-ISSUE-001 | BP-BLUEPRINT-0252-R01-AC-001 | `JEST-CASE backend/src/finance/bulk-invoice-idempotency.helper.spec.ts::FinanceCollection D4 joined journey BP-BLUEPRINT-0252-R01-AC-001 change enrollment after cohort capture: existing batch preserves its` |
| US-19.3 Missing currency, duplicate payer linkage and stale enrollment each produce a visible per-item refusal | PRODUCT-D4-BPA-FINANCE-COLLECTION | BP-INVOICE-ISSUE-001 | BP-BLUEPRINT-0253-R01-AC-001 | `JEST-CASE backend/src/finance/bulk-invoice-idempotency.helper.spec.ts::FinanceCollection D4 joined journey BP-BLUEPRINT-0253-R01-AC-001 missing currency, duplicate payer linkage` |
| US-19.3 Kill the worker after one invoice commits but before acknowledgement | PRODUCT-D4-BPA-FINANCE-COLLECTION | BP-INVOICE-ISSUE-001 | BP-BLUEPRINT-0254-R01-AC-001 | `JEST-CASE backend/src/finance/bulk-invoice-idempotency.helper.spec.ts::FinanceCollection D4 joined journey BP-BLUEPRINT-0254-R01-AC-001 kill the worker after one invoice commits but before acknowledgement` |
| US-19.3 A document names its exact committed invoice version | PRODUCT-D4-BPA-FINANCE-COLLECTION | BP-INVOICE-ISSUE-001 | BP-BLUEPRINT-0255-R01-AC-001 | `JEST-CASE backend/src/finance/bulk-invoice-idempotency.helper.spec.ts::FinanceCollection D4 joined journey BP-BLUEPRINT-0255-R01-AC-001 a document names its exact committed invoice version` |
| US-19.3 Create an invoice and provider initiation without settled funds | PRODUCT-D4-BPA-FINANCE-COLLECTION | BP-INVOICE-ISSUE-001 | BP-BLUEPRINT-0476-R01-AC-001 | `JEST-CASE backend/src/finance/bulk-invoice-idempotency.helper.spec.ts::FinanceCollection D4 joined journey BP-BLUEPRINT-0476-R01-AC-001 create an invoice and provider initiation without settled funds` |
| US-19.5 A waiver cannot impersonate cash/provider settlement or reuse credit/refund authority | PRODUCT-D4-BPA-FINANCE-COLLECTION | BP-INVOICE-WAIVER-001 | BP-INVOICE-WAIVER-AC-001 | `JEST-CASE backend/src/finance/credit-overcredit-guard.spec.ts::FinanceCollection D4 joined journey BP-INVOICE-WAIVER-AC-001 a waiver cannot impersonate cash/provider settlement` |
| US-19.10 A shared-device low-literacy payer sees exact fees/currency and safe alternatives | PRODUCT-D4-BPA-FINANCE-COLLECTION | BP-PAYMENT-ACCESSIBLE-UX-001 | BP-PAYMENT-ACCESSIBLE-UX-AC-001 | `JEST-CASE backend/src/finance/finance-payer-payments.service.spec.ts::FinanceCollection D4 joined journey BP-PAYMENT-ACCESSIBLE-UX-AC-001 a shared-device low-literacy payer sees exact fees/currency` |
| US-19.4 Concurrent/partial allocation, wrong learner/payer/currency, excess amount and correction conserve total captured | PRODUCT-D4-BPA-FINANCE-COLLECTION | BP-PAYMENT-ALLOCATE-001 | BP-PAYMENT-ALLOCATE-AC-001 | `JEST-CASE backend/src/finance/reconciliation-apply.spec.ts::FinanceCollection D4 joined journey BP-PAYMENT-ALLOCATE-AC-001 concurrent/partial allocation, wrong learner/payer/currency` |
| US-19.4 Race refund/allocation with a late authenticated callback: conserve captured amount by account/currency | PRODUCT-D4-BPA-FINANCE-COLLECTION | BP-PAYMENT-ALLOCATE-001 | BP-BLUEPRINT-0058-R04-AC-001 | `JEST-CASE backend/src/finance/reconciliation-apply.spec.ts::FinanceCollection D4 joined journey BP-BLUEPRINT-0058-R04-AC-001 race refund/allocation with a late authenticated callback: conserve` |
| US-19.4 Two concurrent submissions reuse the same bank reference and two corrections compete for remaining value: at most one | PRODUCT-D4-BPA-FINANCE-COLLECTION | BP-PAYMENT-ALLOCATE-001 | BP-BLUEPRINT-0259-R02-AC-001 | `JEST-CASE backend/src/finance/reconciliation-apply.spec.ts::FinanceCollection D4 joined journey BP-BLUEPRINT-0259-R02-AC-001 two concurrent submissions reuse the same bank reference` |
| US-19.4 Concurrent initiation against the same obligation cannot reserve more headroom than available | PRODUCT-D4-BPA-FINANCE-COLLECTION | BP-PAYMENT-ALLOCATE-001 | BP-BLUEPRINT-0261-R02-AC-001 | `JEST-CASE backend/src/finance/reconciliation-apply.spec.ts::FinanceCollection D4 joined journey BP-BLUEPRINT-0261-R02-AC-001 concurrent initiation against the same obligation cannot reserve more` |
| US-19.4 Concurrent allocations racing on settlement and obligation both conserve exact value | PRODUCT-D4-BPA-FINANCE-COLLECTION | BP-PAYMENT-ALLOCATE-001 | BP-BLUEPRINT-0265-R01-AC-001 | `JEST-CASE backend/src/finance/reconciliation-apply.spec.ts::FinanceCollection D4 joined journey BP-BLUEPRINT-0265-R01-AC-001 concurrent allocations racing on settlement` |
| US-19.4 Without an approved allocation policy, settled value stays visibly unallocated | PRODUCT-D4-BPA-FINANCE-COLLECTION | BP-PAYMENT-ALLOCATE-001 | BP-BLUEPRINT-0268-R01-AC-001 | `JEST-CASE backend/src/finance/reconciliation-apply.spec.ts::FinanceCollection D4 joined journey BP-BLUEPRINT-0268-R01-AC-001 without an approved allocation policy` |
| US-19.4 Create an invoice and provider initiation without settled funds | PRODUCT-D4-BPA-FINANCE-COLLECTION | BP-PAYMENT-ALLOCATE-001 | BP-BLUEPRINT-0476-R03-AC-001 | `JEST-CASE backend/src/finance/reconciliation-apply.spec.ts::FinanceCollection D4 joined journey BP-BLUEPRINT-0476-R03-AC-001 create an invoice and provider initiation without settled funds` |
| US-19.7 Wrong merchant/environment/tenant, forged/replayed/late/out-of-order callback, reused provider ID | PRODUCT-D4-BPA-FINANCE-COLLECTION | BP-PAYMENT-CALLBACK-001 | BP-PAYMENT-CALLBACK-AC-001 | `JEST-CASE backend/src/finance/mobile-money-settlement.service.spec.ts::FinanceCollection D4 joined journey BP-PAYMENT-CALLBACK-AC-001 wrong merchant/environment/tenant, forged/replayed/late/out-of-order` |
| US-19.7 Race refund/allocation with a late authenticated callback: conserve captured amount by account/currency | PRODUCT-D4-BPA-FINANCE-COLLECTION | BP-PAYMENT-CALLBACK-001 | BP-BLUEPRINT-0058-R02-AC-001 | `JEST-CASE backend/src/finance/mobile-money-settlement.service.spec.ts::FinanceCollection D4 joined journey BP-BLUEPRINT-0058-R02-AC-001 race refund/allocation with a late authenticated callback: conserve` |
| US-19.7 Mark a webhook public and submit forged/replayed wrong-merchant callback: provider authentication | PRODUCT-D4-BPA-FINANCE-COLLECTION | BP-PAYMENT-CALLBACK-001 | BP-BLUEPRINT-0141-R01-AC-001 | `JEST-CASE backend/src/finance/mobile-money-settlement.service.spec.ts::FinanceCollection D4 joined journey BP-BLUEPRINT-0141-R01-AC-001 mark a webhook public and submit forged/replayed wrong-merchant` |
| US-19.7 Exercise callback-before-response, duplicate, reordered, late-success and conflicting-status callbacks | PRODUCT-D4-BPA-FINANCE-COLLECTION | BP-PAYMENT-CALLBACK-001 | BP-BLUEPRINT-0264-R01-AC-001 | `JEST-CASE backend/src/finance/mobile-money-settlement.service.spec.ts::FinanceCollection D4 joined journey BP-BLUEPRINT-0264-R01-AC-001 exercise callback-before-response, duplicate, reordered` |
| US-19.7 An SMS, STK/USSD screen or browser redirect cannot mark settlement | PRODUCT-D4-BPA-FINANCE-COLLECTION | BP-PAYMENT-CALLBACK-001 | BP-BLUEPRINT-0344-R02-AC-001 | `JEST-CASE backend/src/finance/mobile-money-settlement.service.spec.ts::FinanceCollection D4 joined journey BP-BLUEPRINT-0344-R02-AC-001 an sms, stk/ussd screen or browser redirect cannot mark settlement` |
| US-19.7 Change raw callback bytes, account routing, timestamp or nonce while retaining the signature | PRODUCT-D4-BPA-FINANCE-COLLECTION | BP-PAYMENT-CALLBACK-001 | BP-BLUEPRINT-0411-AC-001 | `JEST-CASE backend/src/finance/mobile-money-settlement.service.spec.ts::FinanceCollection D4 joined journey BP-BLUEPRINT-0411-AC-001 change raw callback bytes, account routing, timestamp` |
| US-19.7 Crash after callback receipt but before durable reconciliation/acknowledgement | PRODUCT-D4-BPA-FINANCE-COLLECTION | BP-PAYMENT-CALLBACK-001 | BP-BLUEPRINT-0412-R01-AC-001 | `JEST-CASE backend/src/finance/mobile-money-settlement.service.spec.ts::FinanceCollection D4 joined journey BP-BLUEPRINT-0412-R01-AC-001 crash after callback receipt but before durable` |
| US-19.7 Deliver an authentic successful callback before initiation response and again after timeout/revocation | PRODUCT-D4-BPA-FINANCE-COLLECTION | BP-PAYMENT-CALLBACK-001 | BP-BLUEPRINT-0449-R02-AC-001 | `JEST-CASE backend/src/finance/mobile-money-settlement.service.spec.ts::FinanceCollection D4 joined journey BP-BLUEPRINT-0449-R02-AC-001 deliver an authentic successful callback before initiation response` |
| US-19.9 Standing, evidence access, deadlines, provider states, provisional treatment, notice/appeal | PRODUCT-D4-BPA-FINANCE-COLLECTION | BP-PAYMENT-DISPUTE-001 | BP-PAYMENT-DISPUTE-AC-001 | `JEST-CASE backend/src/finance/reconciliation.service.spec.ts::FinanceCollection D4 joined journey BP-PAYMENT-DISPUTE-AC-001 standing, evidence access, deadlines, provider states` |
| US-19.9 Race refund, credit and reversal on one settled source: no transition exceeds remaining headroom | PRODUCT-D4-BPA-FINANCE-COLLECTION | BP-PAYMENT-DISPUTE-001 | BP-BLUEPRINT-0269-R03-AC-001 | `JEST-CASE backend/src/finance/reconciliation.service.spec.ts::FinanceCollection D4 joined journey BP-BLUEPRINT-0269-R03-AC-001 race refund, credit and reversal on one settled source: no transition` |
| US-19.9 Create an invoice and provider initiation without settled funds | PRODUCT-D4-BPA-FINANCE-COLLECTION | BP-PAYMENT-DISPUTE-001 | BP-BLUEPRINT-0476-R05-AC-001 | `JEST-CASE backend/src/finance/reconciliation.service.spec.ts::FinanceCollection D4 joined journey BP-BLUEPRINT-0476-R05-AC-001 create an invoice and provider initiation without settled funds` |
| US-19.6 One intent_id and its idempotency_key binding, exact amount/currency, actor/payer/tenant/resource scope | PRODUCT-D4-BPA-FINANCE-COLLECTION | BP-PAYMENT-INITIATE-001 | BP-PAYMENT-INITIATE-AC-001 | `JEST-CASE backend/src/finance/finance-gateway-payments.service.spec.ts::FinanceCollection D4 joined journey BP-PAYMENT-INITIATE-AC-001 one intent_id and its idempotency_key binding, exact amount/currency` |
| US-19.6 Race refund/allocation with a late authenticated callback: conserve captured amount by account/currency | PRODUCT-D4-BPA-FINANCE-COLLECTION | BP-PAYMENT-INITIATE-001 | BP-BLUEPRINT-0058-R01-AC-001 | `JEST-CASE backend/src/finance/finance-gateway-payments.service.spec.ts::FinanceCollection D4 joined journey BP-BLUEPRINT-0058-R01-AC-001 race refund/allocation with a late authenticated callback: conserve` |
| US-19.6 Concurrent initiation against the same obligation cannot reserve more headroom than available | PRODUCT-D4-BPA-FINANCE-COLLECTION | BP-PAYMENT-INITIATE-001 | BP-BLUEPRINT-0261-R01-AC-001 | `JEST-CASE backend/src/finance/finance-gateway-payments.service.spec.ts::FinanceCollection D4 joined journey BP-BLUEPRINT-0261-R01-AC-001 concurrent initiation against the same obligation cannot reserve more` |
| US-19.6 Changing client amount, callback identity, merchant or currency cannot alter the authorized request | PRODUCT-D4-BPA-FINANCE-COLLECTION | BP-PAYMENT-INITIATE-001 | BP-BLUEPRINT-0262-R01-AC-001 | `JEST-CASE backend/src/finance/finance-gateway-payments.service.spec.ts::FinanceCollection D4 joined journey BP-BLUEPRINT-0262-R01-AC-001 changing client amount, callback identity, merchant` |
| US-19.6 Drop the initiation response after the provider accepts it: the operation remains indeterminate with reservation | PRODUCT-D4-BPA-FINANCE-COLLECTION | BP-PAYMENT-INITIATE-001 | BP-BLUEPRINT-0263-R01-AC-001 | `JEST-CASE backend/src/finance/finance-gateway-payments.service.spec.ts::FinanceCollection D4 joined journey BP-BLUEPRINT-0263-R01-AC-001 drop the initiation response after the provider accepts it: the` |
| US-19.6 An award creates neither payment success nor a mutable invoice balance | PRODUCT-D4-BPA-FINANCE-COLLECTION | BP-PAYMENT-INITIATE-001 | BP-BLUEPRINT-0273-R02-AC-001 | `JEST-CASE backend/src/finance/finance-gateway-payments.service.spec.ts::FinanceCollection D4 joined journey BP-BLUEPRINT-0273-R02-AC-001 an award creates neither payment success nor a mutable invoice balance` |
| US-19.6 An offline draft cannot initiate a charge or display settled/failed provider status | PRODUCT-D4-BPA-FINANCE-COLLECTION | BP-PAYMENT-INITIATE-001 | BP-BLUEPRINT-0319-R01-AC-001 | `JEST-CASE backend/src/finance/finance-gateway-payments.service.spec.ts::FinanceCollection D4 joined journey BP-BLUEPRINT-0319-R01-AC-001 an offline draft cannot initiate a charge` |
| US-19.6 Deliver an authentic successful callback before initiation response and again after timeout/revocation | PRODUCT-D4-BPA-FINANCE-COLLECTION | BP-PAYMENT-INITIATE-001 | BP-BLUEPRINT-0449-R01-AC-001 | `JEST-CASE backend/src/finance/finance-gateway-payments.service.spec.ts::FinanceCollection D4 joined journey BP-BLUEPRINT-0449-R01-AC-001 deliver an authentic successful callback before initiation response` |
| US-19.6 Create an invoice and provider initiation without settled funds | PRODUCT-D4-BPA-FINANCE-COLLECTION | BP-PAYMENT-INITIATE-001 | BP-BLUEPRINT-0476-R02-AC-001 | `JEST-CASE backend/src/finance/finance-gateway-payments.service.spec.ts::FinanceCollection D4 joined journey BP-BLUEPRINT-0476-R02-AC-001 create an invoice and provider initiation without settled funds` |
| US-19.6 Lose provider response for a contribution, then retry and send a manual receipt | PRODUCT-D4-BPA-FINANCE-COLLECTION | BP-PAYMENT-INITIATE-001 | BP-BLUEPRINT-0710-R01-AC-001 | `JEST-CASE backend/src/finance/finance-gateway-payments.service.spec.ts::FinanceCollection D4 joined journey BP-BLUEPRINT-0710-R01-AC-001 lose provider response for a contribution, then retry` |
| US-19.6 Seed raw card-data and provider-credential canaries across every BrightPath web/native client, log, queue | PRODUCT-D4-BPA-FINANCE-COLLECTION | BP-PAYMENT-INITIATE-001 | BP-BLUEPRINT-0450-FRESH010-AC-001 | `JEST-CASE backend/src/finance/finance-gateway-payments.service.spec.ts::FinanceCollection D4 joined journey BP-BLUEPRINT-0450-FRESH010-AC-001 seed raw card-data and provider-credential canaries across every` |
| US-19.8 Stable provider identity, retry/timeout, revocation and conflicting evidence never create a new charge | PRODUCT-D4-BPA-FINANCE-COLLECTION | BP-PAYMENT-RECONCILE-001 | BP-PAYMENT-RECONCILE-AC-001 | `JEST-CASE backend/src/finance/reconciliation-engine.service.spec.ts::FinanceCollection D4 joined journey BP-PAYMENT-RECONCILE-AC-001 stable provider identity, retry/timeout, revocation` |
| US-19.8 Race refund/allocation with a late authenticated callback: conserve captured amount by account/currency | PRODUCT-D4-BPA-FINANCE-COLLECTION | BP-PAYMENT-RECONCILE-001 | BP-BLUEPRINT-0058-R03-AC-001 | `JEST-CASE backend/src/finance/reconciliation-engine.service.spec.ts::FinanceCollection D4 joined journey BP-BLUEPRINT-0058-R03-AC-001 race refund/allocation with a late authenticated callback: conserve` |
| US-19.8 A client redirect/prompt or ambiguous payment cannot mark fee settled or auto-reject application | PRODUCT-D4-BPA-FINANCE-COLLECTION | BP-PAYMENT-RECONCILE-001 | BP-BLUEPRINT-0202-R02-AC-001 | `JEST-CASE backend/src/finance/reconciliation-engine.service.spec.ts::FinanceCollection D4 joined journey BP-BLUEPRINT-0202-R02-AC-001 a client redirect/prompt or ambiguous payment cannot mark fee settled` |
| US-19.8 Drop the initiation response after the provider accepts it: the operation remains indeterminate with reservation | PRODUCT-D4-BPA-FINANCE-COLLECTION | BP-PAYMENT-RECONCILE-001 | BP-BLUEPRINT-0263-R02-AC-001 | `JEST-CASE backend/src/finance/reconciliation-engine.service.spec.ts::FinanceCollection D4 joined journey BP-BLUEPRINT-0263-R02-AC-001 drop the initiation response after the provider accepts it: the` |
| US-19.8 Exercise callback-before-response, duplicate, reordered, late-success and conflicting-status callbacks | PRODUCT-D4-BPA-FINANCE-COLLECTION | BP-PAYMENT-RECONCILE-001 | BP-BLUEPRINT-0264-R02-AC-001 | `JEST-CASE backend/src/finance/reconciliation-engine.service.spec.ts::FinanceCollection D4 joined journey BP-BLUEPRINT-0264-R02-AC-001 exercise callback-before-response, duplicate, reordered` |
| US-19.8 Revoke profile, subscription and role after initiation | PRODUCT-D4-BPA-FINANCE-COLLECTION | BP-PAYMENT-RECONCILE-001 | BP-BLUEPRINT-0266-R02-AC-001 | `JEST-CASE backend/src/finance/reconciliation-engine.service.spec.ts::FinanceCollection D4 joined journey BP-BLUEPRINT-0266-R02-AC-001 revoke profile, subscription and role after initiation` |
| US-19.8 An offline draft cannot initiate a charge or display settled/failed provider status | PRODUCT-D4-BPA-FINANCE-COLLECTION | BP-PAYMENT-RECONCILE-001 | BP-BLUEPRINT-0319-R02-AC-001 | `JEST-CASE backend/src/finance/reconciliation-engine.service.spec.ts::FinanceCollection D4 joined journey BP-BLUEPRINT-0319-R02-AC-001 an offline draft cannot initiate a charge` |
| US-19.8 Connection loss, malformed proxy response and process death after possible effect all retain the same indeterminate | PRODUCT-D4-BPA-FINANCE-COLLECTION | BP-PAYMENT-RECONCILE-001 | BP-BLUEPRINT-0320-R02-AC-001 | `JEST-CASE backend/src/finance/reconciliation-engine.service.spec.ts::FinanceCollection D4 joined journey BP-BLUEPRINT-0320-R02-AC-001 connection loss, malformed proxy response` |
| US-19.8 An SMS, STK/USSD screen or browser redirect cannot mark settlement | PRODUCT-D4-BPA-FINANCE-COLLECTION | BP-PAYMENT-RECONCILE-001 | BP-BLUEPRINT-0344-R03-AC-001 | `JEST-CASE backend/src/finance/reconciliation-engine.service.spec.ts::FinanceCollection D4 joined journey BP-BLUEPRINT-0344-R03-AC-001 an sms, stk/ussd screen or browser redirect cannot mark settlement` |
| US-19.8 Crash after callback receipt but before durable reconciliation/acknowledgement | PRODUCT-D4-BPA-FINANCE-COLLECTION | BP-PAYMENT-RECONCILE-001 | BP-BLUEPRINT-0412-R02-AC-001 | `JEST-CASE backend/src/finance/reconciliation-engine.service.spec.ts::FinanceCollection D4 joined journey BP-BLUEPRINT-0412-R02-AC-001 crash after callback receipt but before durable` |
| US-19.8 Deliver an authentic successful callback before initiation response and again after timeout/revocation | PRODUCT-D4-BPA-FINANCE-COLLECTION | BP-PAYMENT-RECONCILE-001 | BP-BLUEPRINT-0449-R03-AC-001 | `JEST-CASE backend/src/finance/reconciliation-engine.service.spec.ts::FinanceCollection D4 joined journey BP-BLUEPRINT-0449-R03-AC-001 deliver an authentic successful callback before initiation response` |
| US-19.8 Revoke the actor/profile after initiating a possibly completed payment | PRODUCT-D4-BPA-FINANCE-COLLECTION | BP-PAYMENT-RECONCILE-001 | BP-BLUEPRINT-0477-AC-001 | `JEST-CASE backend/src/finance/reconciliation-engine.service.spec.ts::FinanceCollection D4 joined journey BP-BLUEPRINT-0477-AC-001 revoke the actor/profile after initiating a possibly completed payment` |
| US-19.8 Lose provider response for a contribution, then retry and send a manual receipt | PRODUCT-D4-BPA-FINANCE-COLLECTION | BP-PAYMENT-RECONCILE-001 | BP-BLUEPRINT-0710-R02-AC-001 | `JEST-CASE backend/src/finance/reconciliation-engine.service.spec.ts::FinanceCollection D4 joined journey BP-BLUEPRINT-0710-R02-AC-001 lose provider response for a contribution, then retry` |
| US-19.9 Excess/concurrent refund, stale approval, provider ambiguity, late outcome | PRODUCT-D4-BPA-FINANCE-COLLECTION | BP-PAYMENT-REFUND-001 | BP-PAYMENT-REFUND-AC-001 | `JEST-CASE backend/src/finance/refunds-workflow.service.spec.ts::FinanceCollection D4 joined journey BP-PAYMENT-REFUND-AC-001 excess/concurrent refund, stale approval, provider ambiguity` |
| US-19.9 Race refund/allocation with a late authenticated callback: conserve captured amount by account/currency | PRODUCT-D4-BPA-FINANCE-COLLECTION | BP-PAYMENT-REFUND-001 | BP-BLUEPRINT-0058-R05-AC-001 | `JEST-CASE backend/src/finance/refunds-workflow.service.spec.ts::FinanceCollection D4 joined journey BP-BLUEPRINT-0058-R05-AC-001 race refund/allocation with a late authenticated callback: conserve` |
| US-19.9 Race refund, credit and reversal on one settled source: no transition exceeds remaining headroom | PRODUCT-D4-BPA-FINANCE-COLLECTION | BP-PAYMENT-REFUND-001 | BP-BLUEPRINT-0269-R01-AC-001 | `JEST-CASE backend/src/finance/refunds-workflow.service.spec.ts::FinanceCollection D4 joined journey BP-BLUEPRINT-0269-R01-AC-001 race refund, credit and reversal on one settled source: no transition` |
| US-19.9 Approve inbound collection only and attempt payout, recurring mandate or refund | PRODUCT-D4-BPA-FINANCE-COLLECTION | BP-PAYMENT-REFUND-001 | BP-BLUEPRINT-0450-AC-001 | `JEST-CASE backend/src/finance/refunds-workflow.service.spec.ts::FinanceCollection D4 joined journey BP-BLUEPRINT-0450-AC-001 approve inbound collection only and attempt payout` |
| US-19.9 Create an invoice and provider initiation without settled funds | PRODUCT-D4-BPA-FINANCE-COLLECTION | BP-PAYMENT-REFUND-001 | BP-BLUEPRINT-0476-R04-AC-001 | `JEST-CASE backend/src/finance/refunds-workflow.service.spec.ts::FinanceCollection D4 joined journey BP-BLUEPRINT-0476-R04-AC-001 create an invoice and provider initiation without settled funds` |
| US-19.9 Source settlement, authority, exact amount/currency, concurrent adjustment | PRODUCT-D4-BPA-FINANCE-COLLECTION | BP-PAYMENT-REVERSAL-001 | BP-PAYMENT-REVERSAL-AC-001 | `JEST-CASE backend/src/finance/refund-allocation-reversal.helper.spec.ts::FinanceCollection D4 joined journey BP-PAYMENT-REVERSAL-AC-001 source settlement, authority, exact amount/currency` |
| US-19.9 Race refund, credit and reversal on one settled source: no transition exceeds remaining headroom | PRODUCT-D4-BPA-FINANCE-COLLECTION | BP-PAYMENT-REVERSAL-001 | BP-BLUEPRINT-0269-R02-AC-001 | `JEST-CASE backend/src/finance/refund-allocation-reversal.helper.spec.ts::FinanceCollection D4 joined journey BP-BLUEPRINT-0269-R02-AC-001 race refund, credit and reversal on one settled source: no transition` |
| US-19.7 Initiation, acceptance, redirect and timeout cannot create a settled fact | PRODUCT-D4-BPA-FINANCE-COLLECTION | BP-PAYMENT-SETTLE-001 | BP-PAYMENT-SETTLE-AC-001 | `JEST-CASE backend/src/finance/stripe-settlement.service.spec.ts::FinanceCollection D4 joined journey BP-PAYMENT-SETTLE-AC-001 initiation, acceptance, redirect and timeout cannot create a settled` |
| US-19.1 Stale version, wrong school/cohort/currency, overlapping applicability | PRODUCT-D5-BPA-FINANCE-COLLECTION | BP-FEE-ITEM-001 | BP-FEE-ITEM-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-acceptance.spec.ts::FinanceCollection acceptance BP-FEE-ITEM-AC-001 stale version, wrong school/cohort/currency` |
| US-19.1 Create two sibling-school policies with differing currency and discount eligibility: draft creation cannot charge a | PRODUCT-D5-BPA-FINANCE-COLLECTION | BP-FEE-ITEM-001 | BP-BLUEPRINT-0250-R01-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-acceptance.spec.ts::FinanceCollection acceptance BP-BLUEPRINT-0250-R01-AC-001 create two sibling-school policies with differing currency` |
| US-19.1 A draft fee cannot issue an invoice | PRODUCT-D5-BPA-FINANCE-COLLECTION | BP-FEE-ITEM-001 | BP-BLUEPRINT-0251-R01-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-acceptance.spec.ts::FinanceCollection acceptance BP-BLUEPRINT-0251-R01-AC-001 a draft fee cannot issue an invoice` |
| US-19.1 A draft with ambiguous cohort, currency, due rule or discount precedence cannot publish or issue obligations | PRODUCT-D5-BPA-FINANCE-COLLECTION | BP-FEE-POLICY-DRAFT-001 | BP-FEE-POLICY-DRAFT-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-acceptance.spec.ts::FinanceCollection acceptance BP-FEE-POLICY-DRAFT-AC-001 a draft with ambiguous cohort, currency, due rule` |
| US-19.2 Concurrent publication freezes one exact version | PRODUCT-D5-BPA-FINANCE-COLLECTION | BP-FEE-POLICY-PUBLISH-001 | BP-FEE-POLICY-PUBLISH-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-acceptance.spec.ts::FinanceCollection acceptance BP-FEE-POLICY-PUBLISH-AC-001 concurrent publication freezes one exact version` |
| US-19.10 Across a school timezone boundary, disputed or indeterminate value cannot trigger an unapproved penalty | PRODUCT-D5-BPA-FINANCE-COLLECTION | BP-FINANCE-DUE-POLICY-001 | BP-FINANCE-DUE-POLICY-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-acceptance.spec.ts::FinanceCollection acceptance BP-FINANCE-DUE-POLICY-AC-001 across a school timezone boundary, disputed` |
| US-19.5 Excess/cross-currency/cross-payer credit, concurrent allocation, reversal | PRODUCT-D5-BPA-FINANCE-COLLECTION | BP-INVOICE-CREDIT-001 | BP-INVOICE-CREDIT-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-acceptance.spec.ts::FinanceCollection acceptance BP-INVOICE-CREDIT-AC-001 excess/cross-currency/cross-payer credit, concurrent allocation` |
| US-19.5 Correct a fee after an invoice is issued and partly settled: issue a linked credit/superseding fact | PRODUCT-D5-BPA-FINANCE-COLLECTION | BP-INVOICE-CREDIT-001 | BP-BLUEPRINT-0256-R01-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-acceptance.spec.ts::FinanceCollection acceptance BP-BLUEPRINT-0256-R01-AC-001 correct a fee after an invoice is issued` |
| US-19.5 Race refund, credit and reversal on one settled source: no transition exceeds remaining headroom | PRODUCT-D5-BPA-FINANCE-COLLECTION | BP-INVOICE-CREDIT-001 | BP-BLUEPRINT-0269-R04-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-acceptance.spec.ts::FinanceCollection acceptance BP-BLUEPRINT-0269-R04-AC-001 race refund, credit and reversal on one settled source: no transition` |
| US-19.3 Concurrency, replay, changed membership/rule, partial batch and lost response yield one exact obligation per operation | PRODUCT-D5-BPA-FINANCE-COLLECTION | BP-INVOICE-ISSUE-001 | BP-INVOICE-ISSUE-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-acceptance.spec.ts::FinanceCollection acceptance BP-INVOICE-ISSUE-AC-001 concurrency, replay, changed membership/rule, partial batch` |
| US-19.3 A client redirect/prompt or ambiguous payment cannot mark fee settled or auto-reject application | PRODUCT-D5-BPA-FINANCE-COLLECTION | BP-INVOICE-ISSUE-001 | BP-BLUEPRINT-0202-R01-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-acceptance.spec.ts::FinanceCollection acceptance BP-BLUEPRINT-0202-R01-AC-001 a client redirect/prompt or ambiguous payment cannot mark fee settled` |
| US-19.3 A draft fee cannot issue an invoice | PRODUCT-D5-BPA-FINANCE-COLLECTION | BP-INVOICE-ISSUE-001 | BP-BLUEPRINT-0251-R02-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-acceptance.spec.ts::FinanceCollection acceptance BP-BLUEPRINT-0251-R02-AC-001 a draft fee cannot issue an invoice` |
| US-19.3 Change enrollment after cohort capture: existing batch preserves its cohort | PRODUCT-D5-BPA-FINANCE-COLLECTION | BP-INVOICE-ISSUE-001 | BP-BLUEPRINT-0252-R01-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-acceptance.spec.ts::FinanceCollection acceptance BP-BLUEPRINT-0252-R01-AC-001 change enrollment after cohort capture: existing batch preserves its` |
| US-19.3 Missing currency, duplicate payer linkage and stale enrollment each produce a visible per-item refusal | PRODUCT-D5-BPA-FINANCE-COLLECTION | BP-INVOICE-ISSUE-001 | BP-BLUEPRINT-0253-R01-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-acceptance.spec.ts::FinanceCollection acceptance BP-BLUEPRINT-0253-R01-AC-001 missing currency, duplicate payer linkage` |
| US-19.3 Kill the worker after one invoice commits but before acknowledgement | PRODUCT-D5-BPA-FINANCE-COLLECTION | BP-INVOICE-ISSUE-001 | BP-BLUEPRINT-0254-R01-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-acceptance.spec.ts::FinanceCollection acceptance BP-BLUEPRINT-0254-R01-AC-001 kill the worker after one invoice commits but before acknowledgement` |
| US-19.3 A document names its exact committed invoice version | PRODUCT-D5-BPA-FINANCE-COLLECTION | BP-INVOICE-ISSUE-001 | BP-BLUEPRINT-0255-R01-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-acceptance.spec.ts::FinanceCollection acceptance BP-BLUEPRINT-0255-R01-AC-001 a document names its exact committed invoice version` |
| US-19.3 Create an invoice and provider initiation without settled funds | PRODUCT-D5-BPA-FINANCE-COLLECTION | BP-INVOICE-ISSUE-001 | BP-BLUEPRINT-0476-R01-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-acceptance.spec.ts::FinanceCollection acceptance BP-BLUEPRINT-0476-R01-AC-001 create an invoice and provider initiation without settled funds` |
| US-19.5 A waiver cannot impersonate cash/provider settlement or reuse credit/refund authority | PRODUCT-D5-BPA-FINANCE-COLLECTION | BP-INVOICE-WAIVER-001 | BP-INVOICE-WAIVER-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-acceptance.spec.ts::FinanceCollection acceptance BP-INVOICE-WAIVER-AC-001 a waiver cannot impersonate cash/provider settlement` |
| US-19.10 A shared-device low-literacy payer sees exact fees/currency and safe alternatives | PRODUCT-D5-BPA-FINANCE-COLLECTION | BP-PAYMENT-ACCESSIBLE-UX-001 | BP-PAYMENT-ACCESSIBLE-UX-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-acceptance.spec.ts::FinanceCollection acceptance BP-PAYMENT-ACCESSIBLE-UX-AC-001 a shared-device low-literacy payer sees exact fees/currency` |
| US-19.4 Concurrent/partial allocation, wrong learner/payer/currency, excess amount and correction conserve total captured | PRODUCT-D5-BPA-FINANCE-COLLECTION | BP-PAYMENT-ALLOCATE-001 | BP-PAYMENT-ALLOCATE-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-acceptance.spec.ts::FinanceCollection acceptance BP-PAYMENT-ALLOCATE-AC-001 concurrent/partial allocation, wrong learner/payer/currency` |
| US-19.4 Race refund/allocation with a late authenticated callback: conserve captured amount by account/currency | PRODUCT-D5-BPA-FINANCE-COLLECTION | BP-PAYMENT-ALLOCATE-001 | BP-BLUEPRINT-0058-R04-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-acceptance.spec.ts::FinanceCollection acceptance BP-BLUEPRINT-0058-R04-AC-001 race refund/allocation with a late authenticated callback: conserve` |
| US-19.4 Two concurrent submissions reuse the same bank reference and two corrections compete for remaining value: at most one | PRODUCT-D5-BPA-FINANCE-COLLECTION | BP-PAYMENT-ALLOCATE-001 | BP-BLUEPRINT-0259-R02-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-acceptance.spec.ts::FinanceCollection acceptance BP-BLUEPRINT-0259-R02-AC-001 two concurrent submissions reuse the same bank reference` |
| US-19.4 Concurrent initiation against the same obligation cannot reserve more headroom than available | PRODUCT-D5-BPA-FINANCE-COLLECTION | BP-PAYMENT-ALLOCATE-001 | BP-BLUEPRINT-0261-R02-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-acceptance.spec.ts::FinanceCollection acceptance BP-BLUEPRINT-0261-R02-AC-001 concurrent initiation against the same obligation cannot reserve more` |
| US-19.4 Concurrent allocations racing on settlement and obligation both conserve exact value | PRODUCT-D5-BPA-FINANCE-COLLECTION | BP-PAYMENT-ALLOCATE-001 | BP-BLUEPRINT-0265-R01-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-acceptance.spec.ts::FinanceCollection acceptance BP-BLUEPRINT-0265-R01-AC-001 concurrent allocations racing on settlement` |
| US-19.4 Without an approved allocation policy, settled value stays visibly unallocated | PRODUCT-D5-BPA-FINANCE-COLLECTION | BP-PAYMENT-ALLOCATE-001 | BP-BLUEPRINT-0268-R01-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-acceptance.spec.ts::FinanceCollection acceptance BP-BLUEPRINT-0268-R01-AC-001 without an approved allocation policy` |
| US-19.4 Create an invoice and provider initiation without settled funds | PRODUCT-D5-BPA-FINANCE-COLLECTION | BP-PAYMENT-ALLOCATE-001 | BP-BLUEPRINT-0476-R03-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-acceptance.spec.ts::FinanceCollection acceptance BP-BLUEPRINT-0476-R03-AC-001 create an invoice and provider initiation without settled funds` |
| US-19.7 Wrong merchant/environment/tenant, forged/replayed/late/out-of-order callback, reused provider ID | PRODUCT-D5-BPA-FINANCE-COLLECTION | BP-PAYMENT-CALLBACK-001 | BP-PAYMENT-CALLBACK-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-acceptance.spec.ts::FinanceCollection acceptance BP-PAYMENT-CALLBACK-AC-001 wrong merchant/environment/tenant, forged/replayed/late/out-of-order` |
| US-19.7 Race refund/allocation with a late authenticated callback: conserve captured amount by account/currency | PRODUCT-D5-BPA-FINANCE-COLLECTION | BP-PAYMENT-CALLBACK-001 | BP-BLUEPRINT-0058-R02-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-acceptance.spec.ts::FinanceCollection acceptance BP-BLUEPRINT-0058-R02-AC-001 race refund/allocation with a late authenticated callback: conserve` |
| US-19.7 Mark a webhook public and submit forged/replayed wrong-merchant callback: provider authentication | PRODUCT-D5-BPA-FINANCE-COLLECTION | BP-PAYMENT-CALLBACK-001 | BP-BLUEPRINT-0141-R01-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-acceptance.spec.ts::FinanceCollection acceptance BP-BLUEPRINT-0141-R01-AC-001 mark a webhook public and submit forged/replayed wrong-merchant` |
| US-19.7 Exercise callback-before-response, duplicate, reordered, late-success and conflicting-status callbacks | PRODUCT-D5-BPA-FINANCE-COLLECTION | BP-PAYMENT-CALLBACK-001 | BP-BLUEPRINT-0264-R01-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-acceptance.spec.ts::FinanceCollection acceptance BP-BLUEPRINT-0264-R01-AC-001 exercise callback-before-response, duplicate, reordered` |
| US-19.7 An SMS, STK/USSD screen or browser redirect cannot mark settlement | PRODUCT-D5-BPA-FINANCE-COLLECTION | BP-PAYMENT-CALLBACK-001 | BP-BLUEPRINT-0344-R02-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-acceptance.spec.ts::FinanceCollection acceptance BP-BLUEPRINT-0344-R02-AC-001 an sms, stk/ussd screen or browser redirect cannot mark settlement` |
| US-19.7 Change raw callback bytes, account routing, timestamp or nonce while retaining the signature | PRODUCT-D5-BPA-FINANCE-COLLECTION | BP-PAYMENT-CALLBACK-001 | BP-BLUEPRINT-0411-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-acceptance.spec.ts::FinanceCollection acceptance BP-BLUEPRINT-0411-AC-001 change raw callback bytes, account routing, timestamp` |
| US-19.7 Crash after callback receipt but before durable reconciliation/acknowledgement | PRODUCT-D5-BPA-FINANCE-COLLECTION | BP-PAYMENT-CALLBACK-001 | BP-BLUEPRINT-0412-R01-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-acceptance.spec.ts::FinanceCollection acceptance BP-BLUEPRINT-0412-R01-AC-001 crash after callback receipt but before durable` |
| US-19.7 Deliver an authentic successful callback before initiation response and again after timeout/revocation | PRODUCT-D5-BPA-FINANCE-COLLECTION | BP-PAYMENT-CALLBACK-001 | BP-BLUEPRINT-0449-R02-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-acceptance.spec.ts::FinanceCollection acceptance BP-BLUEPRINT-0449-R02-AC-001 deliver an authentic successful callback before initiation response` |
| US-19.9 Standing, evidence access, deadlines, provider states, provisional treatment, notice/appeal | PRODUCT-D5-BPA-FINANCE-COLLECTION | BP-PAYMENT-DISPUTE-001 | BP-PAYMENT-DISPUTE-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-acceptance.spec.ts::FinanceCollection acceptance BP-PAYMENT-DISPUTE-AC-001 standing, evidence access, deadlines, provider states` |
| US-19.9 Race refund, credit and reversal on one settled source: no transition exceeds remaining headroom | PRODUCT-D5-BPA-FINANCE-COLLECTION | BP-PAYMENT-DISPUTE-001 | BP-BLUEPRINT-0269-R03-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-acceptance.spec.ts::FinanceCollection acceptance BP-BLUEPRINT-0269-R03-AC-001 race refund, credit and reversal on one settled source: no transition` |
| US-19.9 Create an invoice and provider initiation without settled funds | PRODUCT-D5-BPA-FINANCE-COLLECTION | BP-PAYMENT-DISPUTE-001 | BP-BLUEPRINT-0476-R05-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-acceptance.spec.ts::FinanceCollection acceptance BP-BLUEPRINT-0476-R05-AC-001 create an invoice and provider initiation without settled funds` |
| US-19.6 One intent_id and its idempotency_key binding, exact amount/currency, actor/payer/tenant/resource scope | PRODUCT-D5-BPA-FINANCE-COLLECTION | BP-PAYMENT-INITIATE-001 | BP-PAYMENT-INITIATE-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-acceptance.spec.ts::FinanceCollection acceptance BP-PAYMENT-INITIATE-AC-001 one intent_id and its idempotency_key binding, exact amount/currency` |
| US-19.6 Race refund/allocation with a late authenticated callback: conserve captured amount by account/currency | PRODUCT-D5-BPA-FINANCE-COLLECTION | BP-PAYMENT-INITIATE-001 | BP-BLUEPRINT-0058-R01-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-acceptance.spec.ts::FinanceCollection acceptance BP-BLUEPRINT-0058-R01-AC-001 race refund/allocation with a late authenticated callback: conserve` |
| US-19.6 Concurrent initiation against the same obligation cannot reserve more headroom than available | PRODUCT-D5-BPA-FINANCE-COLLECTION | BP-PAYMENT-INITIATE-001 | BP-BLUEPRINT-0261-R01-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-acceptance.spec.ts::FinanceCollection acceptance BP-BLUEPRINT-0261-R01-AC-001 concurrent initiation against the same obligation cannot reserve more` |
| US-19.6 Changing client amount, callback identity, merchant or currency cannot alter the authorized request | PRODUCT-D5-BPA-FINANCE-COLLECTION | BP-PAYMENT-INITIATE-001 | BP-BLUEPRINT-0262-R01-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-acceptance.spec.ts::FinanceCollection acceptance BP-BLUEPRINT-0262-R01-AC-001 changing client amount, callback identity, merchant` |
| US-19.6 Drop the initiation response after the provider accepts it: the operation remains indeterminate with reservation | PRODUCT-D5-BPA-FINANCE-COLLECTION | BP-PAYMENT-INITIATE-001 | BP-BLUEPRINT-0263-R01-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-acceptance.spec.ts::FinanceCollection acceptance BP-BLUEPRINT-0263-R01-AC-001 drop the initiation response after the provider accepts it: the` |
| US-19.6 An award creates neither payment success nor a mutable invoice balance | PRODUCT-D5-BPA-FINANCE-COLLECTION | BP-PAYMENT-INITIATE-001 | BP-BLUEPRINT-0273-R02-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-acceptance.spec.ts::FinanceCollection acceptance BP-BLUEPRINT-0273-R02-AC-001 an award creates neither payment success nor a mutable invoice balance` |
| US-19.6 An offline draft cannot initiate a charge or display settled/failed provider status | PRODUCT-D5-BPA-FINANCE-COLLECTION | BP-PAYMENT-INITIATE-001 | BP-BLUEPRINT-0319-R01-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-acceptance.spec.ts::FinanceCollection acceptance BP-BLUEPRINT-0319-R01-AC-001 an offline draft cannot initiate a charge` |
| US-19.6 Deliver an authentic successful callback before initiation response and again after timeout/revocation | PRODUCT-D5-BPA-FINANCE-COLLECTION | BP-PAYMENT-INITIATE-001 | BP-BLUEPRINT-0449-R01-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-acceptance.spec.ts::FinanceCollection acceptance BP-BLUEPRINT-0449-R01-AC-001 deliver an authentic successful callback before initiation response` |
| US-19.6 Create an invoice and provider initiation without settled funds | PRODUCT-D5-BPA-FINANCE-COLLECTION | BP-PAYMENT-INITIATE-001 | BP-BLUEPRINT-0476-R02-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-acceptance.spec.ts::FinanceCollection acceptance BP-BLUEPRINT-0476-R02-AC-001 create an invoice and provider initiation without settled funds` |
| US-19.6 Lose provider response for a contribution, then retry and send a manual receipt | PRODUCT-D5-BPA-FINANCE-COLLECTION | BP-PAYMENT-INITIATE-001 | BP-BLUEPRINT-0710-R01-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-acceptance.spec.ts::FinanceCollection acceptance BP-BLUEPRINT-0710-R01-AC-001 lose provider response for a contribution, then retry` |
| US-19.6 Seed raw card-data and provider-credential canaries across every BrightPath web/native client, log, queue | PRODUCT-D5-BPA-FINANCE-COLLECTION | BP-PAYMENT-INITIATE-001 | BP-BLUEPRINT-0450-FRESH010-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-acceptance.spec.ts::FinanceCollection acceptance BP-BLUEPRINT-0450-FRESH010-AC-001 seed raw card-data and provider-credential canaries across every` |
| US-19.8 Stable provider identity, retry/timeout, revocation and conflicting evidence never create a new charge | PRODUCT-D5-BPA-FINANCE-COLLECTION | BP-PAYMENT-RECONCILE-001 | BP-PAYMENT-RECONCILE-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-acceptance.spec.ts::FinanceCollection acceptance BP-PAYMENT-RECONCILE-AC-001 stable provider identity, retry/timeout, revocation` |
| US-19.8 Race refund/allocation with a late authenticated callback: conserve captured amount by account/currency | PRODUCT-D5-BPA-FINANCE-COLLECTION | BP-PAYMENT-RECONCILE-001 | BP-BLUEPRINT-0058-R03-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-acceptance.spec.ts::FinanceCollection acceptance BP-BLUEPRINT-0058-R03-AC-001 race refund/allocation with a late authenticated callback: conserve` |
| US-19.8 A client redirect/prompt or ambiguous payment cannot mark fee settled or auto-reject application | PRODUCT-D5-BPA-FINANCE-COLLECTION | BP-PAYMENT-RECONCILE-001 | BP-BLUEPRINT-0202-R02-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-acceptance.spec.ts::FinanceCollection acceptance BP-BLUEPRINT-0202-R02-AC-001 a client redirect/prompt or ambiguous payment cannot mark fee settled` |
| US-19.8 Drop the initiation response after the provider accepts it: the operation remains indeterminate with reservation | PRODUCT-D5-BPA-FINANCE-COLLECTION | BP-PAYMENT-RECONCILE-001 | BP-BLUEPRINT-0263-R02-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-acceptance.spec.ts::FinanceCollection acceptance BP-BLUEPRINT-0263-R02-AC-001 drop the initiation response after the provider accepts it: the` |
| US-19.8 Exercise callback-before-response, duplicate, reordered, late-success and conflicting-status callbacks | PRODUCT-D5-BPA-FINANCE-COLLECTION | BP-PAYMENT-RECONCILE-001 | BP-BLUEPRINT-0264-R02-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-acceptance.spec.ts::FinanceCollection acceptance BP-BLUEPRINT-0264-R02-AC-001 exercise callback-before-response, duplicate, reordered` |
| US-19.8 Revoke profile, subscription and role after initiation | PRODUCT-D5-BPA-FINANCE-COLLECTION | BP-PAYMENT-RECONCILE-001 | BP-BLUEPRINT-0266-R02-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-acceptance.spec.ts::FinanceCollection acceptance BP-BLUEPRINT-0266-R02-AC-001 revoke profile, subscription and role after initiation` |
| US-19.8 An offline draft cannot initiate a charge or display settled/failed provider status | PRODUCT-D5-BPA-FINANCE-COLLECTION | BP-PAYMENT-RECONCILE-001 | BP-BLUEPRINT-0319-R02-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-acceptance.spec.ts::FinanceCollection acceptance BP-BLUEPRINT-0319-R02-AC-001 an offline draft cannot initiate a charge` |
| US-19.8 Connection loss, malformed proxy response and process death after possible effect all retain the same indeterminate | PRODUCT-D5-BPA-FINANCE-COLLECTION | BP-PAYMENT-RECONCILE-001 | BP-BLUEPRINT-0320-R02-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-acceptance.spec.ts::FinanceCollection acceptance BP-BLUEPRINT-0320-R02-AC-001 connection loss, malformed proxy response` |
| US-19.8 An SMS, STK/USSD screen or browser redirect cannot mark settlement | PRODUCT-D5-BPA-FINANCE-COLLECTION | BP-PAYMENT-RECONCILE-001 | BP-BLUEPRINT-0344-R03-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-acceptance.spec.ts::FinanceCollection acceptance BP-BLUEPRINT-0344-R03-AC-001 an sms, stk/ussd screen or browser redirect cannot mark settlement` |
| US-19.8 Crash after callback receipt but before durable reconciliation/acknowledgement | PRODUCT-D5-BPA-FINANCE-COLLECTION | BP-PAYMENT-RECONCILE-001 | BP-BLUEPRINT-0412-R02-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-acceptance.spec.ts::FinanceCollection acceptance BP-BLUEPRINT-0412-R02-AC-001 crash after callback receipt but before durable` |
| US-19.8 Deliver an authentic successful callback before initiation response and again after timeout/revocation | PRODUCT-D5-BPA-FINANCE-COLLECTION | BP-PAYMENT-RECONCILE-001 | BP-BLUEPRINT-0449-R03-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-acceptance.spec.ts::FinanceCollection acceptance BP-BLUEPRINT-0449-R03-AC-001 deliver an authentic successful callback before initiation response` |
| US-19.8 Revoke the actor/profile after initiating a possibly completed payment | PRODUCT-D5-BPA-FINANCE-COLLECTION | BP-PAYMENT-RECONCILE-001 | BP-BLUEPRINT-0477-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-acceptance.spec.ts::FinanceCollection acceptance BP-BLUEPRINT-0477-AC-001 revoke the actor/profile after initiating a possibly completed payment` |
| US-19.8 Lose provider response for a contribution, then retry and send a manual receipt | PRODUCT-D5-BPA-FINANCE-COLLECTION | BP-PAYMENT-RECONCILE-001 | BP-BLUEPRINT-0710-R02-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-acceptance.spec.ts::FinanceCollection acceptance BP-BLUEPRINT-0710-R02-AC-001 lose provider response for a contribution, then retry` |
| US-19.9 Excess/concurrent refund, stale approval, provider ambiguity, late outcome | PRODUCT-D5-BPA-FINANCE-COLLECTION | BP-PAYMENT-REFUND-001 | BP-PAYMENT-REFUND-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-acceptance.spec.ts::FinanceCollection acceptance BP-PAYMENT-REFUND-AC-001 excess/concurrent refund, stale approval, provider ambiguity` |
| US-19.9 Race refund/allocation with a late authenticated callback: conserve captured amount by account/currency | PRODUCT-D5-BPA-FINANCE-COLLECTION | BP-PAYMENT-REFUND-001 | BP-BLUEPRINT-0058-R05-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-acceptance.spec.ts::FinanceCollection acceptance BP-BLUEPRINT-0058-R05-AC-001 race refund/allocation with a late authenticated callback: conserve` |
| US-19.9 Race refund, credit and reversal on one settled source: no transition exceeds remaining headroom | PRODUCT-D5-BPA-FINANCE-COLLECTION | BP-PAYMENT-REFUND-001 | BP-BLUEPRINT-0269-R01-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-acceptance.spec.ts::FinanceCollection acceptance BP-BLUEPRINT-0269-R01-AC-001 race refund, credit and reversal on one settled source: no transition` |
| US-19.9 Approve inbound collection only and attempt payout, recurring mandate or refund | PRODUCT-D5-BPA-FINANCE-COLLECTION | BP-PAYMENT-REFUND-001 | BP-BLUEPRINT-0450-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-acceptance.spec.ts::FinanceCollection acceptance BP-BLUEPRINT-0450-AC-001 approve inbound collection only and attempt payout` |
| US-19.9 Create an invoice and provider initiation without settled funds | PRODUCT-D5-BPA-FINANCE-COLLECTION | BP-PAYMENT-REFUND-001 | BP-BLUEPRINT-0476-R04-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-acceptance.spec.ts::FinanceCollection acceptance BP-BLUEPRINT-0476-R04-AC-001 create an invoice and provider initiation without settled funds` |
| US-19.9 Source settlement, authority, exact amount/currency, concurrent adjustment | PRODUCT-D5-BPA-FINANCE-COLLECTION | BP-PAYMENT-REVERSAL-001 | BP-PAYMENT-REVERSAL-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-acceptance.spec.ts::FinanceCollection acceptance BP-PAYMENT-REVERSAL-AC-001 source settlement, authority, exact amount/currency` |
| US-19.9 Race refund, credit and reversal on one settled source: no transition exceeds remaining headroom | PRODUCT-D5-BPA-FINANCE-COLLECTION | BP-PAYMENT-REVERSAL-001 | BP-BLUEPRINT-0269-R02-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-acceptance.spec.ts::FinanceCollection acceptance BP-BLUEPRINT-0269-R02-AC-001 race refund, credit and reversal on one settled source: no transition` |
| US-19.7 Initiation, acceptance, redirect and timeout cannot create a settled fact | PRODUCT-D5-BPA-FINANCE-COLLECTION | BP-PAYMENT-SETTLE-001 | BP-PAYMENT-SETTLE-AC-001 | `JEST-CASE backend/src/common/graph-finance-collection-acceptance.spec.ts::FinanceCollection acceptance BP-PAYMENT-SETTLE-AC-001 initiation, acceptance, redirect and timeout cannot create a settled` |

---

## Agent implementation request

Copy when asking an agent to implement this feature (`@` this file):

```text
Implement feature 19 (BPA-FINANCE-COLLECTION) from @features/feature-19-finance-collection.md on branch `feature/19-finance-collection`.
Work strictly layer by layer, one graph task at a time, and only after the previous task's evidence is retained:
  D1 PRODUCT-D1-BPA-FINANCE-COLLECTION: keep the requirement trace (SPEC-CASE requirement-trace) true; do not edit requirements to fit code.
  D2 PRODUCT-D2-BPA-FINANCE-COLLECTION: add the nonactivating policy helper and its spec at backend/src/common/graph-finance-collection-policy-helper.spec.ts; it enables no operation and carries no secret, provider or tenant value.
  D3 PRODUCT-D3-BPA-FINANCE-COLLECTION: implement the server-side trust/data primitives behind NestJS DTOs with explicit tenant plus school/resource predicates; regenerate OpenAPI and the TypeScript and Dart client projections through the pinned scripts only.
  D4 PRODUCT-D4-BPA-FINANCE-COLLECTION: compose the D3 primitives into the portal journeys named under Screen Requirements (MUI, same-origin /api BFF); no direct Supabase business-data calls.
  D5 PRODUCT-D5-BPA-FINANCE-COLLECTION: write the acceptance, adverse-case and mutation proofs at backend/src/common/graph-finance-collection-acceptance.spec.ts and retain environment evidence; infer no deployment or production success.
Map every Gherkin scenario to its Test Coverage Map anchor and make each anchor a real, passing case in its canonical check (backend: node scripts/canonical-backend-verification.mjs run, then check, with the Docker daemon verified first).
Respect the god-file caps (service <= 200 lines, controller <= 150) by extracting -helper.ts files; never hand-edit generated files; every schema change is a migration with RLS and tenant_id.
Do not implement behavior not in this spec. Where this spec says OPEN, stop and record the owner decision instead of choosing a value.
```

---

## Definition of Done

- [ ] every anchor implemented and passing in its canonical check
- [ ] migrations applied and reversible; OpenAPI + generated clients regenerated
- [ ] isolation / authorization negative tests pass
- [ ] UX states + accessibility verified; docs and living reference updated
- [ ] graph product completion recorded; release-profile status updated
- [ ] all 30 functional requirements (FR-001..FR-030) and Success Criteria SC-001..SC-005 satisfied
- [ ] Test Coverage Map complete: 345 anchors across the five graph tasks in `features/anchors/BPA-FINANCE-COLLECTION.json`, none renamed or weakened to pass
- [ ] fee item, invoice issuance and allocation (list A) are proven end to end with exact decimal arithmetic and a multi-currency refusal, each with a real red/green mutation
- [ ] an interrupted cohort issuance resumes to exactly one invoice per item and a complete list of unfinished items (stress loop with injected failures)
- [ ] no code path creates a settled fact from an initiation, acceptance, redirect, timeout, SMS or client assertion (negative tests plus static check)
- [ ] rows outside list A (fee-policy, waiver, credit, provider initiation/callback/settle/reconcile, refund, reversal, dispute, due-policy, payer UX) are absent from navigation, OpenAPI discovery and the SDK under FIRST_SCHOOL_PORTAL_V1 with a denial proof
- [ ] the OPEN fee-version publication gap (`DECISION::BP-FEE-POLICY-PUBLISH-001`) is resolved by the independent subset review, or invoice issuance from a fee version remains disabled and documented as such
- [ ] list A screens have retained Vitest plus axe evidence for loading, empty, partial, error, offline, denied and conflict states, and a keyboard-only and NVDA pass recorded as profile evidence
- [ ] the provisional rate limits are configured, tested for fail-closed behaviour when the throttler store is unavailable, and recorded with the LB-34 measurement
- [ ] every `PENDING` global cell named in FR-030 for rows 36, 37 and 39 is replaced in the register by `APPLIES` or `N/A:<decision-receipt-ref>` through the LB-06 review before any RELEASE-READY claim, with the online-only evidence for `BP_GLOBAL_AC_005` retained

---

## Out of Scope

- Manual cash and bank settlement recording, financial corrections, reports, exports, aid, payment plans and debt actions ([Feature 18 — Finance adjustments](feature-18-finance-adjustments.md)).
- SaaS subscription billing, plans, add-ons and platform invoices (subscription features, `backend/src/billing`).
- Selecting, contracting or configuring any payment provider (M-Pesa, MTN MoMo, Airtel Money, Stripe, bank/open-banking): each needs its own provider decision and operation admission.
- Card-data handling beyond the prohibition; any hosted card page or tokenisation product.
- Tax, VAT, general-ledger and accounting-provider posting.
- Library, transport, boarding and canteen charges as fee sources (each domain feature supplies items; library fines are in [Feature 23](feature-23-library.md)).
- Native-app payment flows and offline payment drafts (no admitted profile).
- Procurement and vendor payments.

---

## Release Status

Profile positions come from `PRODUCT_REQUIREMENT_REGISTER.csv` and `FIRST_SCHOOL_PORTAL_V1.md` (itself a DRAFT, unapproved proposal). Nothing in this table enables an operation; enabling needs the ADR-007 envelope and the owner's trust decisions.

| Requirement | Register profile | Record kind | FIRST_SCHOOL_PORTAL_V1 position |
|---|---|---|---|
| `BP-FEE-ITEM-001` | PILOT_TEMPLATE_UNAPPROVED | ATOMIC_REQUIREMENT | List A: proposed ENABLED |
| `BP-FEE-POLICY-DRAFT-001` | FULL_SCOPE_PROPOSAL_UNAPPROVED | ATOMIC_REQUIREMENT | Not listed: disabled (no reachable success path, BP-RELEASE-AC-001) |
| `BP-FEE-POLICY-PUBLISH-001` | FULL_SCOPE_PROPOSAL_UNAPPROVED | ATOMIC_REQUIREMENT | Not listed: disabled (no reachable success path, BP-RELEASE-AC-001) |
| `BP-FINANCE-DUE-POLICY-001` | FULL_SCOPE_PROPOSAL_UNAPPROVED | CONTROL_PREREQUISITE | Not listed: disabled (no reachable success path, BP-RELEASE-AC-001) |
| `BP-INVOICE-CREDIT-001` | PILOT_TEMPLATE_UNAPPROVED | ATOMIC_REQUIREMENT | List B: owner-decision candidate (LB-07); disabled unless the packet enables it |
| `BP-INVOICE-ISSUE-001` | PILOT_TEMPLATE_UNAPPROVED | ATOMIC_REQUIREMENT | List A: proposed ENABLED |
| `BP-INVOICE-WAIVER-001` | FULL_SCOPE_PROPOSAL_UNAPPROVED | ATOMIC_REQUIREMENT | Not listed: disabled (no reachable success path, BP-RELEASE-AC-001) |
| `BP-PAYMENT-ACCESSIBLE-UX-001` | FULL_SCOPE_PROPOSAL_UNAPPROVED | CONTROL_PREREQUISITE | Not listed: disabled (no reachable success path, BP-RELEASE-AC-001) |
| `BP-PAYMENT-ALLOCATE-001` | PILOT_TEMPLATE_UNAPPROVED | ATOMIC_REQUIREMENT | List A: proposed ENABLED |
| `BP-PAYMENT-CALLBACK-001` | PILOT_TEMPLATE_UNAPPROVED | ATOMIC_REQUIREMENT | List C: disabled in this profile |
| `BP-PAYMENT-DISPUTE-001` | PILOT_TEMPLATE_UNAPPROVED | ATOMIC_REQUIREMENT | List C: disabled in this profile |
| `BP-PAYMENT-INITIATE-001` | PILOT_TEMPLATE_UNAPPROVED | ATOMIC_REQUIREMENT | List C: disabled in this profile |
| `BP-PAYMENT-RECONCILE-001` | PILOT_TEMPLATE_UNAPPROVED | ATOMIC_REQUIREMENT | List C: disabled in this profile |
| `BP-PAYMENT-REFUND-001` | PILOT_TEMPLATE_UNAPPROVED | ATOMIC_REQUIREMENT | List B: owner-decision candidate (LB-07); disabled unless the packet enables it |
| `BP-PAYMENT-REVERSAL-001` | PILOT_TEMPLATE_UNAPPROVED | ATOMIC_REQUIREMENT | List B: owner-decision candidate (LB-07); disabled unless the packet enables it |
| `BP-PAYMENT-SETTLE-001` | FULL_SCOPE_PROPOSAL_UNAPPROVED | ATOMIC_REQUIREMENT | Not listed: disabled (no reachable success path, BP-RELEASE-AC-001) |

**FIRST_SCHOOL_PORTAL_V1:** `BP-FEE-ITEM-001` (row 36), `BP-INVOICE-ISSUE-001` (row 37) and `BP-PAYMENT-ALLOCATE-001` (row 39) are list A: proposed ENABLED, depending on LB-07 and OWNER-API-001. `BP-INVOICE-CREDIT-001`, `BP-PAYMENT-REFUND-001` (credits and refunds disabled) and `BP-PAYMENT-REVERSAL-001` (enabled if the school accepts bank transfers) are list B. `BP-PAYMENT-INITIATE-001`, `-CALLBACK-001`, `-RECONCILE-001` and `-DISPUTE-001` are list C: disabled, and the profile states payments are manual cash and bank recording only with no provider. `BP-FEE-POLICY-DRAFT-001`, `BP-FEE-POLICY-PUBLISH-001`, `BP-INVOICE-WAIVER-001`, `BP-PAYMENT-SETTLE-001`, `BP-FINANCE-DUE-POLICY-001` and `BP-PAYMENT-ACCESSIBLE-UX-001` are unlisted and disabled (see the OPEN gap on fee-version publication).

**Waiting on owner decisions:** OWNER-FINANCE-001 and the school's fee schedule (2026-11-13), PROFILE-R1 (2026-11-06), OWNER-PROVIDER-001 (provider extension), OWNER-API-001, LB-07 (allocation, discount and due policy), LB-08 (retention, tax).

**Post-launch rows:** fee-policy draft/publish (if the gap resolves post-launch), waiver and credit, settle/callback/initiate/reconcile (only with an admitted provider), refund, reversal and dispute, then due-policy and payer UX controls.

**Activation blockers from the register (generated).** 16 of the 16 owned rows carry at least one `PENDING` global cell (table under Requirements); each such row stays unapprovable and unactivatable until its cells are dispositioned (BP-GLOBAL-AC-013). `FIRST_SCHOOL_PORTAL_V1` is a DRAFT, unapproved profile with activation state `NOT_LISTED`, so a list-A row is only "proposed ENABLED (draft, unapproved)" until PROFILE-R1 approval and the ADR-007 signed envelope admit it; nothing in this file is ENABLED today.

---

## Masterpiece Conformance

Guiding question: if this spec is followed strictly, does it produce the PRODUCTION-COMPLETE outcome defined in `docs/architecture/MASTERPIECE_WORKFLOW.md`? Answer: only for the rows a release profile enables, and only after the evidence below exists; this file is a Draft control hypothesis, not an approval (every governing decision carries `implementation_approval: false`).

### 1. Specification integrity

Evidence that this file is the correct, current, complete-enough expression of the outcome: it traces 16 PRODUCT_SPEC requirements and 69 acceptance criteria (each cited by id in Functional Requirements, Gherkin and the Test Coverage Map) to 35 accepted Blueprint candidates and 40 normative Blueprint spans (Blueprint Reconciliation), to the release-profile position of every row (Release Status) and to the owner decisions named under Related. Facts cite their source; assumptions are labelled under Assumptions; every material unknown is an OPEN item with a decision id or an owner and due date (Dependencies, Risks & Open Questions), and none is resolved by invention.

Evidence that would prove this specification wrong (falsifiers; any one returns the work to the earliest affected phase and repairs the clause before code or tests are made green against it):

1. The independent LB-06 review reads `BP-FEE-ITEM-001` as including versioning and publication: the two unlisted fee-policy requirements would be redundant or would need to be re-parented, and rows 36 and 37 would have to say how publication is separated.
2. The school's real fees are cash-only with receipt books and no invoice at all: obligation issuance (row 37) would be reduced to receipt-first recording and the profile would change.
3. A provider is admitted earlier than planned (for example mobile money for fee payment): every provider fact in the Blueprint 9.4 list must exist first, and the native-app surface table in CLAUDE.md would then apply to payer payment.
4. Observed bursar practice allocates by informal priority the school cannot write down: the "no automatic allocation" default stands, and explicit allocation stays a manual act with a visible unallocated remainder.
5. The live data shows invoices already edited after issue or payments allocated by an undocumented rule: the backfill needs a reconstruction and an incident review before trust.

### 2. Implementation conformance

Chain per requirement: requirement -> acceptance criteria -> decision -> implementation boundary -> independent evidence -> production signal -> recovery control. Detection is the anchor set plus the production signals; containment is the release-profile gate (no row is reachable unless a profile names it), the per-feature flag and the server-side kill switch; reversal is the expand/contract rollback or forward-recovery path in Rollout, Migration & Feature Flags.

| Requirement | ACs | Decision | Implementation boundary (graph tasks) | Independent evidence (D5 acceptance anchors) | Production signal | Recovery control |
|---|---|---|---|---|---|---|
| `BP-FEE-ITEM-001` | 3 | `DECISION::BP-FEE-ITEM-001` | PRODUCT-D2..D5-BPA-FINANCE-COLLECTION | `backend/src/common/graph-finance-collection-acceptance.spec.ts` | in-use change refusals; `finance.fee.published` | idempotent retry, append-only correction, flag/kill switch (Failure Modes & Recovery) |
| `BP-FEE-POLICY-DRAFT-001` | 1 | `DECISION::BP-FEE-POLICY-DRAFT-001` | PRODUCT-D2..D5-BPA-FINANCE-COLLECTION | `backend/src/common/graph-finance-collection-acceptance.spec.ts` | ambiguous-draft refusals | idempotent retry, append-only correction, flag/kill switch (Failure Modes & Recovery) |
| `BP-FEE-POLICY-PUBLISH-001` | 1 | `DECISION::BP-FEE-POLICY-PUBLISH-001` | PRODUCT-D2..D5-BPA-FINANCE-COLLECTION | `backend/src/common/graph-finance-collection-acceptance.spec.ts` | publish conflicts; versions frozen | idempotent retry, append-only correction, flag/kill switch (Failure Modes & Recovery) |
| `BP-FINANCE-DUE-POLICY-001` | 1 | `DECISION::BP-FINANCE-DUE-POLICY-001` | PRODUCT-D2..D5-BPA-FINANCE-COLLECTION | `backend/src/common/graph-finance-collection-acceptance.spec.ts` | consequences created without a policy (must be zero) | idempotent retry, append-only correction, flag/kill switch (Failure Modes & Recovery) |
| `BP-INVOICE-CREDIT-001` | 3 | `DECISION::BP-INVOICE-CREDIT-001` | PRODUCT-D2..D5-BPA-FINANCE-COLLECTION | `backend/src/common/graph-finance-collection-acceptance.spec.ts` | credit headroom refusals | idempotent retry, append-only correction, flag/kill switch (Failure Modes & Recovery) |
| `BP-INVOICE-ISSUE-001` | 8 | `DECISION::BP-INVOICE-ISSUE-001` | PRODUCT-D2..D5-BPA-FINANCE-COLLECTION | `backend/src/common/graph-finance-collection-acceptance.spec.ts` | batch item outcomes; oldest unfinished batch | idempotent retry, append-only correction, flag/kill switch (Failure Modes & Recovery) |
| `BP-INVOICE-WAIVER-001` | 1 | `DECISION::BP-INVOICE-WAIVER-001` | PRODUCT-D2..D5-BPA-FINANCE-COLLECTION | `backend/src/common/graph-finance-collection-acceptance.spec.ts` | waiver vs credit race refusals | idempotent retry, append-only correction, flag/kill switch (Failure Modes & Recovery) |
| `BP-PAYMENT-ACCESSIBLE-UX-001` | 1 | `DECISION::BP-PAYMENT-ACCESSIBLE-UX-001` | PRODUCT-D2..D5-BPA-FINANCE-COLLECTION | `backend/src/common/graph-finance-collection-acceptance.spec.ts` | payment-pending views vs false failure labels | idempotent retry, append-only correction, flag/kill switch (Failure Modes & Recovery) |
| `BP-PAYMENT-ALLOCATE-001` | 7 | `DECISION::BP-PAYMENT-ALLOCATE-001` | PRODUCT-D2..D5-BPA-FINANCE-COLLECTION | `backend/src/common/graph-finance-collection-acceptance.spec.ts` | oldest unallocated settled value; allocation refusals | idempotent retry, append-only correction, flag/kill switch (Failure Modes & Recovery) |
| `BP-PAYMENT-CALLBACK-001` | 8 | `DECISION::BP-PAYMENT-CALLBACK-001` | PRODUCT-D2..D5-BPA-FINANCE-COLLECTION | `backend/src/common/graph-finance-collection-acceptance.spec.ts` | `payment.evidence.rejected` by reason class | idempotent retry, append-only correction, flag/kill switch (Failure Modes & Recovery) |
| `BP-PAYMENT-DISPUTE-001` | 3 | `DECISION::BP-PAYMENT-DISPUTE-001` | PRODUCT-D2..D5-BPA-FINANCE-COLLECTION | `backend/src/common/graph-finance-collection-acceptance.spec.ts` | open disputes by age | idempotent retry, append-only correction, flag/kill switch (Failure Modes & Recovery) |
| `BP-PAYMENT-INITIATE-001` | 11 | `DECISION::BP-PAYMENT-INITIATE-001` | PRODUCT-D2..D5-BPA-FINANCE-COLLECTION | `backend/src/common/graph-finance-collection-acceptance.spec.ts` | oldest indeterminate intent; double-charge alarm (must be zero) | idempotent retry, append-only correction, flag/kill switch (Failure Modes & Recovery) |
| `BP-PAYMENT-RECONCILE-001` | 13 | `DECISION::BP-PAYMENT-RECONCILE-001` | PRODUCT-D2..D5-BPA-FINANCE-COLLECTION | `backend/src/common/graph-finance-collection-acceptance.spec.ts` | reconciliation age | idempotent retry, append-only correction, flag/kill switch (Failure Modes & Recovery) |
| `BP-PAYMENT-REFUND-001` | 5 | `DECISION::BP-PAYMENT-REFUND-001` | PRODUCT-D2..D5-BPA-FINANCE-COLLECTION | `backend/src/common/graph-finance-collection-acceptance.spec.ts` | refund headroom refusals; indeterminate refunds | idempotent retry, append-only correction, flag/kill switch (Failure Modes & Recovery) |
| `BP-PAYMENT-REVERSAL-001` | 2 | `DECISION::BP-PAYMENT-REVERSAL-001` | PRODUCT-D2..D5-BPA-FINANCE-COLLECTION | `backend/src/common/graph-finance-collection-acceptance.spec.ts` | reversal records | idempotent retry, append-only correction, flag/kill switch (Failure Modes & Recovery) |
| `BP-PAYMENT-SETTLE-001` | 1 | `DECISION::BP-PAYMENT-SETTLE-001` | PRODUCT-D2..D5-BPA-FINANCE-COLLECTION | `backend/src/common/graph-finance-collection-acceptance.spec.ts` | settled facts without conclusive evidence (must be zero) | idempotent retry, append-only correction, flag/kill switch (Failure Modes & Recovery) |

A check counts as evidence only if it exercises the authoritative NestJS boundary, can fail (mutation proof, BP-GLOBAL-AC-012), and is bound to the exact tree and environment claimed; a green unit test, a contained release guard or a dormant route is not conformance evidence for the code behind it.

### 3. Completion path

- **IMPLEMENTED**: code written for D2 to D4; verification may still be open.
- **VERIFIED**: every anchor in the Test Coverage Map is green on the exact tree through the canonical backend battery.
- **CODE-CONVERGED**: the frozen zero anchor plus two qualifying unchanged fresh-process repeats; this proves repository convergence only.
- **RELEASE-READY**: exact artifact, migration, configuration, recovery, security and operational evidence ready for promotion under a named profile.
- **PRODUCTION-COMPLETE**: deployed, the critical journeys below and their SLO signals healthy through the observation window, follow-ups owned.
- **FIXED-NOT-LIVE**: repository work verified but a declared owner action (profile approval, counsel matrix, provider decision, deployment) remains; it is never called deployed or closed, and each such item has a named owner in Open Questions.

Critical journeys that define completion for this feature:

- A finance preparer drafts a fee, an approver publishes it as an immutable version, and an obligation cohort is issued exactly once.
- A payment recorded manually is allocated explicitly and the unallocated remainder stays visible.
- A payer sees exact fees and currency; a payment timeout shows "reconciliation pending" and never a wrong paid or failed label (when a provider is admitted).
- Crossing a due date produces no overdue consequence unless an approved policy exists.

Observation window and on-call follow OWNER-OPS-001 (DECIDED): the 28-day window from S3, solo on-call in school hours, 99.5 percent of school-hours probe intervals healthy for the list A journeys, zero invariant alarms, zero invoices edited after issue and zero settled facts without evidence during the window. Per-signal thresholds are the proposals under Observability & Operations until the profile confirms them; nothing here claims they are met.

Reachability: rows 36, 37 and 39 are list A and are the only rows of this feature that can become RELEASE-READY and PRODUCTION-COMPLETE for the first school, and only after PROFILE-R1, resolution of the fee-version publication gap, the school's signed fee policy (2026-11-13) and the finance evidence matrix pass. The other thirteen requirements are disabled or unlisted and can reach at most VERIFIED/CODE-CONVERGED as dark target code. The live finance, financial and billing modules are admitted code containing provider initiation, auto-match, reminders, editable fees and stored balances that are in audit scope; a release guard that answers 503 is containment, not conformance evidence. FIXED-NOT-LIVE items and owners: fee-version publication decision (owner with LB-06 review, PROFILE-R1), fee schedule, methods and roles (school via owner, 2026-11-13), provider admission (owner, post-launch), retention and tax stance (counsel, LB-08).

**Observation window (cross-spec convention).** For `FIRST_SCHOOL_PORTAL_V1` the controlled-release observation window is 28 days from S3 (the first qualifying teaching day under LB-06-F13, planning 2027-01-11) to S3+28, with paper dual-running and the solo on-call of OWNER-OPS-001-ONCALL; for a row that profile does not enable, PRODUCTION-COMPLETE means the server denial proof stays healthy through that window. A later profile names its own window in its approved profile (planning default 28 days). Platform RPO/RTO follow the OWNER-OPS-001-TARGETS evidence gate (README cross-spec conventions).
