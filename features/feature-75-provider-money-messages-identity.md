# Feature: Provider Money, Messaging and Identity Operation Separation

**Feature ID:** 75
**BrightPath feature:** BPB-PROVIDER-MONEY-MESSAGES-IDENTITY
**Branch pattern:** `feature/75-provider-money-messages-identity`
**Status:** Draft
**Created:** 2026-10-09
**Input:** Refund, payout, recurring mandate, card tokenization, mobile payment prompt and inbound collection are different provider operations, each admitted independently by an exact provider/account/environment/country/currency decision, with stable intent and effect identity and no raw card or provider credential in any client, log or store
**Graph tasks:** PRODUCT-D1-BPB-PROVIDER-MONEY-MESSAGES-IDENTITY (spec) · PRODUCT-D2..D5-BPB-PROVIDER-MONEY-MESSAGES-IDENTITY (implementation)
**Depends on:** Graph `requires` (generated from `docs/product/PRODUCT_DEVELOPMENT_TASKS.json`; a named D3 must be proved first): [feature-05](feature-05-auth-ceremonies.md) `PRODUCT-D3-BPA-AUTH-CEREMONIES` (before this feature's D4/D5); [feature-09](feature-09-communication-moderation.md) `PRODUCT-D3-BPA-COMMUNICATION-MODERATION` (before this feature's D4/D5); [feature-19](feature-19-finance-collection.md) `PRODUCT-D3-BPA-FINANCE-COLLECTION` (before this feature's D4/D5); [feature-73](feature-73-provider-custody.md) `PRODUCT-D3-BPB-PROVIDER-CUSTODY` (before this feature's D4/D5); always GRAPH-SETUP, BLUEPRINT-SEMANTICS and this feature's own D1 to D2 to D3 chain. Functional context (informative, not graph edges): graph prerequisites BLUEPRINT-SEMANTICS and GRAPH-SETUP; PRODUCT-D3-BPA-AUTH-CEREMONIES, PRODUCT-D3-BPA-COMMUNICATION-MODERATION, PRODUCT-D3-BPA-FINANCE-COLLECTION and PRODUCT-D3-BPB-PROVIDER-CUSTODY (before D4/D5); [73 Provider custody](feature-73-provider-custody.md) supplies the provider decision, credential custody and negative-evidence rules reused here
**Related:** BP-BLUEPRINT-0450-MANDATE-001, BP-BLUEPRINT-0450-PAYOUT-001, BP-BLUEPRINT-0450-PROMPT-001, BP-BLUEPRINT-0450-TOKENIZE-001 (candidate BP-CAND-0450); BP-INT-PROVIDER-001; SECURITY_SPEC section 1.6 (provider-owned authentication factors); INV-MONEY-001 to INV-MONEY-017, INV-CONC-002, INV-CONC-008, INV-CONC-014, INV-CONC-021, INV-AUTHZ-008, INV-TENANCY-005 to INV-TENANCY-007, INV-AUTHZ-028; OWNER-PROVIDER-001, OWNER-COMMERCIAL-001

---

## User Stories

### US-75.1: Recurring mandate is its own operation
**As a** finance approver at a school or at BrightPath
**I want** a recurring-payment mandate to be admitted only as its own exact operation
**So that** proving one-off collection or refund never lets a standing debit be created

**Priority:** P1
**Independent test:** In an isolated approved mandate fixture a valid operation advances only through its declared states and keeps its original identity after response loss; with only collection enabled it is denied before any effect
**Acceptance scenarios:** see US-75.1 under Acceptance Criteria

### US-75.2: Payout is its own operation
**As a** finance approver
**I want** paying money out to a recipient to be admitted separately from collecting or refunding
**So that** no payout can occur on the strength of a collection or refund approval

**Priority:** P1
**Independent test:** In an isolated payout fixture a valid exact operation progresses through declared states and keeps identity after response loss; with only collection enabled it denies before effect; wrong provider, account or scope and stale authority deny
**Acceptance scenarios:** see US-75.2 under Acceptance Criteria

### US-75.3: Mobile payment prompt is its own operation
**As a** parent or payer using a mobile-money prompt
**I want** the prompt to be sent only when that exact provider operation is admitted and its authority is current
**So that** I am never prompted for an amount, account or currency BrightPath is not authorized to collect

**Priority:** P1
**Independent test:** A prompt fixture advances through declared states, a lost response keeps the original identity (no duplicate prompt), and a collection-only configuration denies before any prompt is sent
**Acceptance scenarios:** see US-75.3 under Acceptance Criteria

### US-75.4: Card tokenization is its own operation
**As a** security reviewer
**I want** card tokenization admitted separately, with raw card data never entering BrightPath clients, logs or stores
**So that** BrightPath stays outside card-data custody unless a distinct operation proves otherwise

**Priority:** P1
**Independent test:** A tokenization fixture progresses through declared states with a stable identity; collection-only configuration denies before effect; a seeded card-number canary appears in no log, store or client artifact
**Acceptance scenarios:** see US-75.4 under Acceptance Criteria

### US-75.5: One operation proof never admits another across money, messaging and identity
**As a** platform owner
**I want** the same exact-operation rule enforced in finance, communication and authentication modules
**So that** a provider approved for one channel, factor or currency cannot be used for another

**Priority:** P2
**Independent test:** Approving one operation for one provider leaves a sibling operation for the same provider denied in each of the three modules
**Acceptance scenarios:** see US-75.5 under Acceptance Criteria (covered by the four operation scenarios and the shared policy)

---

## Requirements

### Functional Requirements

- **FR-001** (BP-BLUEPRINT-0450-MANDATE-001): A recurring mandate MUST be an independently admitted exact provider/account/environment/country/currency operation with its own current authority, stable intent/effect topology, provider state machine, privacy rules, limits and reconciliation contract; proving collection or refund MUST NOT admit it.
- **FR-002** (BP-BLUEPRINT-0450-MANDATE-001): In an isolated approved fixture, a valid mandate operation MUST progress only through its declared states, and a lost response MUST preserve the original intent and effect identity (no second mandate). With only collection enabled it MUST deny before effect.
- **FR-003** (BP-BLUEPRINT-0450-PAYOUT-001): A payout MUST be an independently admitted exact operation with the same properties as FR-001, and proving collection or refund MUST NOT admit it.
- **FR-004** (BP-BLUEPRINT-0450-PAYOUT-001): A valid payout MUST advance only through declared states, preserve identity after response loss, and deny before effect when only collection is enabled; re-sending the same payout request (same `intent_id`) MUST return the original payout and MUST NOT create a second one.
- **FR-005** (BP-BLUEPRINT-0450-PROMPT-001): A mobile payment prompt MUST be an independently admitted exact operation with the same properties as FR-001; proving inbound collection or refund MUST NOT admit it.
- **FR-006** (BP-BLUEPRINT-0450-PROMPT-001): A valid prompt MUST advance only through declared states, an ambiguous post-send timeout MUST remain indeterminate and non-repeatable (no duplicate prompt), and a collection-only configuration MUST deny before the prompt is sent.
- **FR-007** (BP-BLUEPRINT-0450-TOKENIZE-001): Card tokenization MUST be an independently admitted exact operation with the same properties as FR-001; proving collection or refund MUST NOT admit it.
- **FR-008** (BP-BLUEPRINT-0450-TOKENIZE-001): A valid tokenization MUST advance only through declared states, preserve identity after response loss, and deny before effect when only collection is enabled.
- **FR-009** (BP-BLUEPRINT-0450-MANDATE-001, BP-BLUEPRINT-0450-PAYOUT-001, BP-BLUEPRINT-0450-PROMPT-001, BP-BLUEPRINT-0450-TOKENIZE-001): For every one of the four operations a wrong provider, account, tenant/school scope, environment, country or currency, and stale or expired authority MUST deny the operation before effect.
- **FR-010** (BP-BLUEPRINT-0450-MANDATE-001, BP-BLUEPRINT-0450-PAYOUT-001, BP-BLUEPRINT-0450-PROMPT-001, BP-BLUEPRINT-0450-TOKENIZE-001): Real provider values and provider behavior remain unresolved inputs; this feature's evidence uses isolated approved fixtures only and MUST NOT make a real provider call or cause a real money effect.
- **FR-011** (BP-BLUEPRINT-0450-TOKENIZE-001): Raw card data and provider credentials MUST NOT enter BrightPath clients, logs or stores; only provider-issued opaque tokens or references MAY be stored, bound to tenant and payer.
- **FR-012** (BP-BLUEPRINT-0450-PROMPT-001): Intent, effect and provider-reference namespaces MUST be distinct; replay identity MUST bind every effect-defining input (amount, currency, payer, invoice, account) so a changed input is a new intent (INV-CONC-008).
- **FR-013** (BP-BLUEPRINT-0450-PAYOUT-001): All amounts MUST use exact minor units with an explicit ISO currency; provider unit rules apply only to the provider-bound amount (INV-MONEY-002, INV-MONEY-004).
- **FR-014** (BP-BLUEPRINT-0450-MANDATE-001): Money-bearing provider effects MUST reserve an authoritative entitlement before dispatch and MUST revalidate current authority before every delayed effect (INV-AUTHZ-008).
- **FR-015** (derived from BP-INT-PROVIDER-001 and BP-BLUEPRINT-0019-R01-AC-001, owned by feature 73; not an ac_map requirement of this feature and not separately anchored here): Messaging channels (SMS, email, WhatsApp, push) and identity factors in the communication and auth modules MUST apply the same exact-operation admission, so approval of one channel or factor never admits another.

### Global acceptance applicability (BP-GLOBAL-AC-013, generated from the register)

Every owned row carries the per-row cells of `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv` columns `BP_GLOBAL_AC_001..013`. Under BP-GLOBAL-AC-013 and PRODUCT_SPEC section 6 an `APPLIES` cell is discharged by this spec's FRs, Gherkin scenarios and Definition of Done (security/isolation in Data Ownership & Isolation and Security, Privacy & Offline; accessibility in UX Content; offline in Security, Privacy & Offline; operations in Observability & Operations; release in Release Status), and a `PENDING` cell is an open owner/reviewer disposition that blocks approval and activation of the row; it is never read as satisfied.

| Rows | Record kind / profile | `APPLIES` | `PENDING` |
|------|-----------------------|-----------|-----------|
| `BP-BLUEPRINT-0450-MANDATE-001`, `BP-BLUEPRINT-0450-PAYOUT-001`, `BP-BLUEPRINT-0450-PROMPT-001`, `BP-BLUEPRINT-0450-TOKENIZE-001` | ATOMIC_REQUIREMENT / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |

---

## Assumptions

- `FIRST_SCHOOL_PORTAL_V1` enables no payment provider and no SMS/WhatsApp/push provider: manual cash and bank recording only; one transactional email provider if the owner accepts OWNER-PROVIDER-001 option A. The four operations here are disabled in V1 and in every profile until each has its own decision.
- The D2 deliverable is a pure fail-closed helper (`backend/src/common/graph-provider-money-messages-identity-policy-helper.ts`) with the operation-separation rule, the state-machine guard and the identity-preservation rule; D3 wires it into finance, communication and auth; D4 aligns API contracts and portal/Flutter screens; D5 adds the acceptance spec.
- The write-path scope of this feature spans finance, communication and auth because provider-operation admission is enforced in those modules; the four atomic requirements in the ac_map are the money operations. Messaging and identity operations are enforced by the same helper but their atomic rows belong to the communication and authentication features.
- M-Pesa, Airtel Money, MTN MoMo, Stripe-style cards and bank rails are candidates; their names carry no authority.
- Observed on the live tree on 2026-10-09 and not guaranteed stable: `initiateMpesa` raises an STK push and retains an ambiguous timeout as `unknown` while blocking a duplicate push; M-Pesa/MTN/Airtel/Stripe initiation and webhook handlers exist as Edge Functions and backend services; refund orchestration and settlement headroom checks exist. No payout, recurring mandate or card-tokenization operation was found.

## Edge Cases

- Prompt accepted by the provider, response lost: identity preserved, status reconciled through the provider query, no second prompt.
- Same payer, same invoice, different amount: a new intent (not a replay).
- Provider returns a different currency or account than the decision: deny and quarantine, never convert.
- Mandate created, then the school's entitlement lapses: no new debit; the mandate enters a revocation path.
- Payout to a recipient whose account details changed after approval: deny; re-approval required.
- Tokenization returns a token already bound to another payer or tenant: reject and alert.
- Callback arrives before the request record exists: park by correlation key, never settle without a matched intent.
- Sandbox success for one operation: no effect on any other operation or currency.
- Rate or quota exhaustion at the provider: typed `PROVIDER_THROTTLED`, retry later, no duplicate.
- Collection-only configuration receives a payout call from a stale client: deny before effect with an audit fact.

## Success Criteria

- **SC-001**: Every Gherkin scenario has at least one executable anchor and every ac_map entry of D1 to D5 is covered.
- **SC-002**: For each of the four operations, the negative matrix (collection-only, wrong provider, wrong account, wrong scope, stale authority, wrong currency) denies before effect in 100 percent of cases, with zero provider calls recorded in the fixture.
- **SC-003**: After a simulated response loss, each operation produces exactly one effect and one identity across 100 repeated retries.
- **SC-004**: A card-number and credential canary appears in zero logs, database rows, client bundles, test snapshots and audit payloads.
- **SC-005**: No amount is represented as a binary float anywhere in the four operation paths; every money row names its currency.

---

## Data Ownership & Isolation

| Rule | Requirement |
|------|-------------|
| **Tenant, school and payer scope** | Every intent, effect, token reference, mandate and payout row carries `tenant_id`, the ADR-006 leaf school and, where relevant, the payer or recipient id; every query predicates all applicable scopes (service_role bypasses RLS). |
| **Provider-account provenance** | A provider callback or lifecycle event resolves to exactly one tenant merchant configuration; ambiguous or cross-tenant correlation is refused (INV-TENANCY-005 to INV-TENANCY-007). |
| **Roles and capabilities** | Each operation has its own catalogue capability. Finance preparer and finance approver are separate (separation of duties per school policy, LB-07). A payer acts only on their own obligations through payer-authorized routes (INV-AUTHZ-015). Role rank grants nothing. |
| **Operation decision** | Platform-level provider/product/version rows are control-plane catalogue class; tenant-level account bindings are tenant-scoped and independently reviewed. |
| **Secrets** | Provider credentials are server-side, encrypted, write-only; card data never stored. |
| **Cross-tenant access** | Another tenant's intent, token or payout answers 404. |

---

## Key Entities

- **ProviderOperationDecision**: versioned admission of one exact operation (mandate, payout, prompt, tokenization, collection, refund) for one provider, account, environment, country and currency.
- **OperationIntent** and **OperationEffect**: distinct identity namespaces for what the user asked and what the provider did, with a declared state machine.
- **ProviderReference**: provider-issued reference or opaque token, bound to tenant and payer.
- **Mandate**, **Payout**, **PaymentPrompt**, **TokenizationRequest**: state-machine records for the four operations.
- **FixtureProvider** (test only): isolated approved provider double that records calls and never touches a real account.
- **OperationSeparationDecision** (D2 helper output): allow, deny-before-effect with reason, or indeterminate.

---

## API Requirements

| Method | Endpoint | Auth | Purpose |
|--------|----------|------|---------|
| `POST` | `/finance/mandates` (proposed) | Capability `finance.mandate.create` | Create a recurring mandate intent |
| `POST` | `/finance/payouts` (proposed) | Capability `finance.payout.create` plus approval | Create a payout intent |
| `POST` | `/finance/mpesa/initiate`, `/finance/payments/mtn/initiate`, `/finance/payments/airtel/initiate` (existing, `FinanceGatewayPaymentsController`) and `/finance/subscription-payments/mpesa/initiate` (existing, `SubscriptionPaymentInitiationController`) | Payer-authorized route | Send a mobile payment prompt; each becomes its own admitted `PROMPT` operation per provider |
| `GET` | `/finance/mpesa/status/:checkoutRequestId` (existing) | Payer relationship or finance capability; tenant + school + intent ownership predicate | Prompt status from the backend record, never a direct provider read by the client |
| `POST` | `/finance/stripe/create-intent` (existing) | Payer-authorized route | Card collection intent; tokenization stays a separate `TOKENIZE` operation and is not admitted by this route |
| `POST` | `/finance/tokenization/sessions` (proposed) | Capability `finance.tokenize.start` | Start provider-hosted tokenization; return only the provider's hosted entry reference |
| `GET` | `/finance/operations/:id` (proposed) | Catalogue capability `finance.operation.read` or the payer/recipient relationship to that exact intent; predicates `tenant_id`, leaf `organization_id` and intent ownership; other-tenant, other-school and other-payer ids answer the same `404` as an absent id | State and reconciliation status of one intent |
| `GET` | `/finance/settings/mpesa`, `/finance/settings/stripe`, `/finance/settings/gateways` (existing, `FinanceGatewaySettingsController` / `FinanceGatewayConfigController`) | Finance configuration capability (today role-gated) | Redacted configuration; this feature adds the admission status per operation and never returns a secret |

Every endpoint has a validated DTO, Swagger decorators, regenerated OpenAPI and clients, and pages at 100 or fewer. Each effectful mutation requires `intent_id` (UUID) with the durable idempotency contract: a repeated `intent_id` with identical effect-defining inputs returns the original result, a changed input returns `409 INTENT_CONFLICT`. Rate limits: every initiation and creation endpoint has its own limiter keyed on the verified principal, the payer and the tenant, with an atomic counter shared across Vercel instances that fails closed (no dispatch) when the counter store is unavailable and answers `429` with the registered retry semantics (SECURITY_SPEC 1.2). A structural limit applies regardless of numbers: at most one non-terminal `PROMPT` intent per (payer, obligation, provider account) at a time. Numeric limits are profile evidence; recommended starting values are an OPEN item under Dependencies. **Disabled versus not admitted:** an operation absent from the active release profile is refused by the release-admission layer before any domain read with the release-admission response (today `ReleaseAdmissionGuard`, `503`); an operation the profile admits but whose exact provider/account/country/currency decision does not match answers `403 OPERATION_NOT_ADMITTED`. The two are never conflated. Error codes: `OPERATION_NOT_ADMITTED` (403), `PROVIDER_ACCOUNT_MISMATCH` (403), `AUTHORITY_STALE` (409), `INTENT_CONFLICT` (409), `OUTCOME_INDETERMINATE` (202 with status link), `PROVIDER_THROTTLED` (429). Authorization predicate: tenant, school, principal, payer or recipient relationship, catalogue operation and decision currency.

### Cross-spec API conventions (features/README.md, items 1 to 7)

Route paths in this file are relative to the global `/api/v1` prefix (`backend/src/app-setup.ts`). Effectful mutations carry the `Idempotency-Key` header (SECURITY_SPEC 1.5; the existing `IdempotencyInterceptor` also accepts the legacy `X-Idempotency-Key`) plus a body `intent_id`, both bound to `catalogue_operation_id`, actor/scope and semantic digest. An error code here that is not already in `DOMAIN.CATEGORY.SPECIFIC` form is a working label that feature 53 registers in that form in `backend/src/common/errors/error-codes.ts`; statuses come from `ERROR_STATUS_MAP` (no `206`, no `423`). An operation the active profile does not admit answers the single registered disabled-operation response before any domain read (today `503 RELEASE_AUTHORITY_UNAVAILABLE` from `ReleaseAdmissionGuard`; target `404 RELEASE.OPERATION.DISABLED`, and `503 RELEASE.AUTHORITY.UNAVAILABLE` only while the release authority is unavailable, decided O-53-4), and clients discriminate by `code`, never by HTTP status. Target lists are keyset-paginated, default 25 and at most 100 per page; an existing offset-paged route inventoried in this file is current state to migrate, not the target. Any rate limit named here is a provisional planning value applied as a per-route `@Throttle` override on the shared `PostgresThrottlerStorage` tiers (short 5 per 1 s, medium 30 per 10 s, long 120 per 60 s; SECURITY_SPEC 1.2), with counters shared across instances, fail-closed on counter-store failure, `429` with `Retry-After` and no existence leak, calibrated by LB-34.

## Screen Requirements

Portal (MUI v7) for finance staff; Flutter native (Material 3) for payers where a profile enables the native collection; neither is enabled in V1.

### [View: Payment operations (portal)]
- Operation list with state chips (`Requested`, `Awaiting provider`, `Succeeded`, `Failed`, `Unknown - being checked`), never colour only.
- Unknown state is visibly non-actionable: the "retry" control is replaced by "checking with the provider" until reconciled (INV-TRUTH-015).
- **Loading** skeleton; **empty** "No payment operations yet"; **error** alert with a correlation id; **denied** page without exposing other tenants' data; **offline** banner, initiation disabled.

### [View: Mobile payment prompt (native, payer)]
Amount, currency, account and merchant shown before confirmation; after confirmation the screen shows "check your phone" and polls the backend status, never the provider; a lost connection shows the last known state, never "paid".

### [View: Card entry]
Provider-hosted entry only; BrightPath renders no card field.

Accessibility: WCAG 2.2 AA; large touch targets; money formatted with currency symbol and code (INV-MONEY-001).

---

## Data Model Requirements

**Scope columns and delivery path (cross-spec conventions 8, 9 and 18).** Every tenant-scoped table this file proposes or changes (parent, child, fact, event, grant and projection tables alike) carries `tenant_id` and, when school-scoped, the ADR-006 leaf `organization_id`, with composite same-scope foreign keys, even where a row below lists only its distinguishing columns; a `NULL` `organization_id` is never a wildcard, and a table without `tenant_id` must name a proposed closed catalogue class with server-derived scope and independent review. A row below that omits these columns is a defect, not an exemption. Migrations go only through `supabase/migrations/` with RLS enabled; because no D2-D5 task in `PRODUCT_DEVELOPMENT_TASKS.json` declares `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` or `packages/**`, delivering any table, column or regenerated client here needs the catalogue-level GRAPH-TASKS rebind first (graph scope rejects undeclared paths; `new_paths` does not widen it).

Migrations only; RLS on; `tenant_id` on tenant-scoped tables; reversible. Money columns are `bigint` minor units with a `currency char(3)` column and a CHECK against the approved currency list; API DTOs carry money as decimal strings, never JSON numbers (`@db.Decimal`/minor-unit values serialise as strings, INV-MONEY-002).

| Table | Key columns | Rules |
|-------|-------------|-------|
| `provider_operation_decisions` | `id`, `catalogue_operation_id`, `provider`, `product_version`, `country`, `currency`, `account_ref`, `environment`, `evidence_digest`, `valid_from`, `valid_to` | Shared with feature 73; operation vocabulary closed: `COLLECTION`, `REFUND`, `PAYOUT`, `MANDATE`, `TOKENIZE`, `PROMPT` |
| `operation_intents` | `id`, `tenant_id`, `organization_id`, `operation`, `intent_id`, `input_digest`, `state`, `decision_id` | Unique `(tenant_id, intent_id)`; `input_digest` binds amount, currency, payer, account |
| `operation_effects` | `id`, `tenant_id`, `organization_id`, `intent_ref`, `provider_ref`, `state`, `settled_amount_minor`, `currency` | Append-only transitions; monotonic provider lifecycle (INV-CONC-021); composite same-tenant, same-school FK to `operation_intents` (a tenant-scoped transactional table always carries `tenant_id`, CLAUDE.md rule 5) |
| `payment_methods_tokens` | `id`, `tenant_id`, `organization_id`, `payer_id`, `provider_token`, `brand_last4_masked` | No PAN or CVV columns exist; unique token per tenant; `provider_token` encrypted at rest and never returned to a client or log |
| `mandates`, `payouts` | `id`, `tenant_id`, `organization_id`, `operation_effect_id`, `amount_minor`, `currency`, `status` | Money as integer minor units with currency CHECK |

---

## Security, Privacy & Offline

- **Threats**: operation confusion (collection approval reused for payout), duplicate prompts or payouts from retries, callback spoofing, wrong-account settlement, card-data capture through logs or client code, replay of a stale approval, sandbox-to-live substitution, token reuse across payers.
- **PII**: payer names, phone numbers, account references, amounts; no card data; phone numbers masked in logs.
- **Audit events**: `operation.admission.denied`, `operation.intent.created`, `operation.effect.transitioned`, `operation.indeterminate`, `operation.reconciled`, `mandate.revoked`, `payout.approved`, each with actor, tenant, school, operation, decision id, outcome and correlation id; no payloads.
- **Authorization denials** are logged without protected identifiers or payloads.
- **Offline**: money-moving operations are online-only. A native client MAY retain a pending user intent only as an allowlisted operation record with durable intent and explicit conflict/indeterminate state; it never replays a payout, mandate or tokenization automatically and never queues arbitrary HTTP. The portal service worker caches no payment response. Unknown outcomes remain visibly unknown.

---

## Non-Functional Requirements

Budgets are proposed starting values; measured thresholds belong in release-profile evidence on a low-end Android (2-3 GB RAM) over 3G and on the school connection.

- **Latency (server, p95)**: admission decision 100 ms; intent creation 400 ms; provider round trip bounded by explicit timeouts (default 10 s) and then indeterminate; status read 200 ms.
- **Data budget**: payer prompt screen under 40 KB of JSON and no images; status polling no faster than every 5 s for at most 2 minutes, then slower.
- **Scale**: up to 1,500 learners and 150 staff per school; peak around term start with up to 200 concurrent prompts per tenant; intent uniqueness enforced by the database, not by process memory.
- **Availability and RPO/RTO**: intents and effects are durable before any provider call (marker before effect, INV-CONC-002); a restart loses no acknowledged intent; RTO equals redeploy time; reconciliation cron closes unknowns. Platform RPO/RTO are evidence-gated (OWNER-OPS-001-TARGETS): no RPO or RTO figure is stated until 7 green backup nights and one real-artifact restore on the production project exist; afterwards RTO 4 h / RPO 24 h are targets claimable only while the backup heartbeat is green (no more than 26 h since the last success), the latest real-artifact restore receipt is no more than 35 days old and the school keeps paper registers and receipt books, and the RTO is replaced by the measured staging-drill value plus 50 percent.
- **Localisation**: English only in V1; amounts in the decision's ISO currency and exact minor units; no float; locale number formats via fixtures (BP-GLOBAL-AC-009); phone numbers in E.164.
- **Accessibility**: WCAG 2.2 AA.
- **Retention**: intents, effects and audit facts follow the finance retention policy (LB-08); tokens deleted on payer revocation.

## Observability & Operations

- **Logs/metrics/traces**: redacted structured logs with correlation id, tenant, school, operation, decision id, state; metrics `operation_admission_denied_total` by reason, `operation_intent_total` by operation, `operation_indeterminate_total`, `operation_reconcile_latency_seconds`, `provider_throttled_total`, `duplicate_intent_total`.
- **Alerts and SLO**: alert on any provider call recorded without an admitted decision (must be zero), on unknowns older than 30 minutes, on callbacks with no matching intent, on a decision expiring within 14 days.
- **Audit events**: as listed.
- **Runbook entries** (owner: finance operations and operations lead): disable a provider operation (kill switch); reconcile unknown outcomes; handle a duplicate-prompt complaint; revoke a mandate; rotate provider credentials; sandbox-to-live cutover checklist.
- **Support tooling**: operator view of intent, effect and decision for a correlation id; no secret or token display.

## Failure Modes & Recovery

| Failure | Detection | User-visible behaviour | Idempotency / reconciliation | Recovery |
|---------|-----------|------------------------|------------------------------|----------|
| Network loss before request | No provider record | "Not sent; try again" | Intent not dispatched; same `intent_id` reusable | Retry |
| Provider outage | Timeout or 5xx | "Provider unavailable" | Post-send timeout recorded as indeterminate and non-repeatable | Reconcile by provider query |
| Partial write: intent stored, dispatch not | Marker present, no effect | "Pending" | Worker dispatches once from the durable marker | Lease worker |
| Duplicate request | Unique `(tenant_id, intent_id)` | Original result | One effect | None |
| Concurrent edit | Conditional update | "Changed elsewhere" | Version column | Reload |
| Lost response | Client timeout | Status shows true state on reload | Identity preserved | None |
| Revoked access mid-flow | Authority re-derived before delayed effect | "No longer authorized" | Effect not sent | Re-approve |
| Callback before request | No matching intent | None | Parked by correlation key | Match when intent appears or alert |
| Provider/account mismatch | Account check at admission and callback | Denied | Quarantine, no settlement | Operator review |
| Stale decision | `valid_to` passed | Denied | Revalidate before every delayed effect | Renew decision |
| Token for wrong payer | Binding check | Rejected | Token not stored | Alert |

## Rollout, Migration & Feature Flags

- **Release-profile gating**: all four operations are disabled in `FIRST_SCHOOL_PORTAL_V1`; the existing collection initiators stay behind the release admission guard (503 when disabled).
- **Migration order**: (1) additive tables and nullable `decision_id` columns; (2) ship the pure helper in observe-only mode on the existing collection path; (3) enforce admission for collection and refund; (4) add the four new operations behind per-operation flags that are off in all profiles; (5) enable one operation per profile after its own decision. Reversible until step 3.
- **Data import**: no historical data is converted into mandates, payouts or tokens; existing payment rows are untouched.
- **Flags and kill switches**: per-operation flag and per-provider kill switch evaluated before each dispatch, including delayed effects.
- **Rollback**: disable flags; tables remain; unreconciled unknowns are processed by the reconciliation job before any table is dropped.

## Dependencies, Risks & Open Questions

**Upstream**: auth ceremonies, communication moderation, finance collection (the exact-money state machine, Chapter 9 of the Blueprint), and [73](feature-73-provider-custody.md). **Downstream**: [76](feature-76-provider-webhook-delivery.md) (inbound provider callbacks use separate authentication), refund and reconciliation features.

| Risk | Mitigation |
|------|------------|
| Operation names blur (is an M-Pesa STK push a "prompt" or a "collection"?) | Reconciliation item 2 below; a decision row names the exact operation id |
| Fixtures diverge from real provider behavior | Evidence is labeled fixture-only; each real provider needs sandbox and controlled-live receipts before activation |
| Duplicate effects under retries | Marker-before-effect, unique intent, lease workers, indeterminate non-repeatable |
| Card data creep through logs | Canary tests, redaction at the logger, no PAN columns |

| Open question | Owner | Proposed due |
|---------------|-------|--------------|
| Which payment or messaging providers does any profile enable (OWNER-PROVIDER-001)? | Product, finance, operations, legal owners | Before the LB-06 review (owner to confirm) |
| Is an STK-style prompt a separate admitted operation from the inbound collection it starts? | Engineering lead with the finance owner (LB-09 catalogue) | Before the catalogue is drafted |
| Commercial terms, fees and cost owner per provider (OWNER-COMMERCIAL-001) | Owner | Before any provider is contracted |
| Write boundary: no task in `PRODUCT_DEVELOPMENT_TASKS.json` lists `supabase/migrations/**` or `backend/prisma/schema.prisma`, so the tables in Data Model Requirements cannot be delivered inside the current D3-D5 ceilings | Engineering lead (graph lane) | Before D3; recommended default: add a migration task for this feature, or keep D3 to the pure helper plus observe-only admission on the existing collection path until the ceiling is widened |
| Starting rate limits before measurement | Operations owner with security review (SECURITY_SPEC 1.2) | Before any profile enables an operation; recommended defaults: 3 prompt initiations per payer per 10 minutes, 30 per tenant per minute, 10 payout or mandate creations per approver per hour |

### Decisions applied 2026-10-09

On 2026-10-09 the owner delegated every open decision raised by these specs ("for all decisions, i let you make them all using the advisor."). The decisions below are recorded in `docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md`, section "Decisions 2026-10-09 (owner delegation via advisor)", on branch `feature/owner-decisions-2026-10-07`, with the full text, rationale and authorities of each. Every item this file labels open, every "recommended default" and every open question in this file that one of these decisions answers is closed by it: the decision id and value below govern over any older wording in this file. DECIDED-PENDING-EVIDENCE values bind as the provisional target until the named evidence exists. OWNER-ONLY items stay open and are the owner's act. None of this enables an operation: enablement still needs the signed receipts (PROFILE-R1, PROFILE-R2, TRUST-R1, TRUST-R2).

- **STRUCT-CATALOGUE-REBIND** (DECIDED). Should the graph task catalogue (PRODUCT_DEVELOPMENT_TASKS.json) let feature tasks write the shared schema, migration, OpenAPI and client-projection files they need (README structural item; convention 18)? **Decided value:** One governed catalogue-level data rebind through a GRAPH-TASKS scope (executed by the catalogue-rebind lane, not by this file) adds `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` and `packages/**` to every D3/D4 task whose spec proposes a table, column, index, route DTO or regenerated client, plus `docs/database-schema.md`, `docs/architecture/RBAC.md` and `docs/architecture/ROUTE_CLASSIFICATION.md` to the D3/D4 tasks that change a table, capability or route, and `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` to the D1 task of every feature that needs a NEW-CLAUSE. Binding rules: `new_paths` in an anchors file never widens graph scope; no criterion is satisfied by placing its logic or test in an unrelated in-scope file; a D3 that needs a migration is not IMPLEMENTED or VERIFIED until the rebind receipt exists; generated files change only through the pinned generators (`packages/**` generated outputs, `backend/openapi.json` via swagger:export) and migrations follow rule 5 (RLS, `tenant_id`, leaf `organization_id` where school-scoped, or a declared closed class); concurrent writers serialize through the graph scope-conflict rule. Per-change GE receipts stay owner acts.
- **STRUCT-MODULE-PATH-WIDEN** (DECIDED). Per-feature module and test paths outside the declared write sets (PATH-GAP items and 'amend graph write paths' questions): audit, academic, gdpr, hr, mentorship, platform, security/maintenance, attendance pages, sync, scripts/, .github/workflows, vercel.json, portal and Flutter test files. How are they admitted? **Decided value:** Same mechanism as STRUCT-CATALOGUE-REBIND but a separate, per-feature GRAPH-TASKS edit; it is NOT covered by the four-glob rebind and must not be reported as done. Each exact path is added to the owning D2-D5 task before that task starts. Defaults per feature where the spec offers an in-boundary alternative: 02 delivers assessment persistence under feature 01's footprint; 35 keeps manifests and bindings as signed content-addressed files (no table); 37 keeps principal/ anchors as shared-contract proof and records BP-BLUEPRINT-0249-R03, 0274-R04 and 0511-REPORT as unverified at module level; 45 hosts mentorship under backend/src/alumni/** until widened; 75 and 85 deliver pure policy and observe-only admission first; 77 wraps the academic/research-projects prototype through the university facade instead of widening into academic/. Paths to add: 01 backend/src/attendance/** and portal attendance pages; 04 lead route and reviewer screens; 07 clinical-* files and backend/src/sync/* (removal of clinic_visits from ALLOWED_SYNC_TABLES stays a feature 57 obligation); 15 backend/src/audit/** and storage modules; 17 backend/src/hr/** and pages/staff; 24 backend/src/academic/** and backend/src/gdpr/**; 33 backend/src/security/** and backend/src/maintenance/**; 36 platform slug/domain/deletion modules; 46 apps/portal/src/pages/alumni/ operator page; 49, 50, 51, 52, 53, 54, 55, 56 the named portal *.test.tsx and one Flutter widget test path per touched screen; 73 portal OAuth/Bearer files; 76 webhook processor, integrations-webhooks controller/service/DTO and the platform probe/SSRF guard; 78 settings/security/platform audit-read code; 80 scripts/, .github/workflows/, vercel.json and Flutter tests (workflow edits keep the protected-path rules).
- **STRUCT-GLOBAL-AC-PENDING** (OWNER-ONLY). PENDING cells in the register's BP_GLOBAL_AC_001..012 columns on every feature's requirements (the 'global acceptance applicability' OPEN in each spec). **Decided value:** Disposition rule decided and binding: no atomic requirement is activated and no control prerequisite is cited as satisfied until each `BP-GLOBAL-AC-001..012` cell is APPLIES with evidence or `N/A:<decision-receipt-ref>`; N/A is never inferred from a feature being disabled. The cell values come only from the second blind independent review (LB-06-K14) reconciled with the first, then the owner's receipts (LB-06-K11 groups, R1). Rows outside the profile keep PENDING and stay disabled. Stays open, owner-only.
- **O-53-4** (DECIDED). The one registered response for a profile-disabled or unadmitted operation (also README design change 5 and former O-41-1). **Decided value:** An operation not in the release is absent (router 404). A compiled-but-unadmitted operation answers a byte-identical `404` with the registered code `RELEASE.OPERATION.DISABLED` (retryable=false, also emitted for unregistered routes). While the release authority itself is unavailable, product routes answer `503 RELEASE.AUTHORITY.UNAVAILABLE` (retryable=true), replacing the unregistered `RELEASE_AUTHORITY_UNAVAILABLE`. Clients discriminate by code only. Entity-level not-found codes inside an admitted operation are unchanged. The blanket 503 stays the containment from Stage A until per-operation admission ships (LB-35). Every denial is audited without payload.
- **DC-5** (DECIDED). Consistency-pass change 5: RELEASE.OPERATION.DISABLED as a working code name. **Decided value:** `RELEASE.OPERATION.DISABLED` is the final registered name (status 404 per O-53-4); `RELEASE.AUTHORITY.UNAVAILABLE` (503) is the second registered code.
- **LB-08-COUNSEL-ENGAGE** (OWNER-ONLY). LB-08: engage qualified legal/privacy counsel (and DPO duties) in the first school's jurisdiction, sign the data-processing agreement and approve subprocessors and public texts. **Decided value:** Owner act: engage counsel memo-first the week the country is named (2026-10-16); go/no-go memo 2026-10-30; draft matrix, DPA and transfer analysis 2026-11-13; final 2026-11-27; signed by 2026-12-04 (cutover precondition C-5). Until then no real learner or staff data in any environment, staging included. Stays open, owner-only.
- **LB-34** (DECIDED-PENDING-EVIDENCE). Rate-limit calibration: every provisional per-operation throttle a spec introduces (04, 08, 24, 28, 29 FR-032, 44, 54, 59, 64, 68, 69 FR-012, 75, 84, 89) plus the live tiers. **Decided value:** Adopt each spec's stated value as the provisional planning value, implemented as a per-route @Throttle override read from configuration, on the shared PostgresThrottlerStorage across Vercel instances, fail-closed on counter-store failure, answering 429 with Retry-After and a neutral body. Live tiers stay short 5/1 s, medium 30/10 s, long 120/60 s. Calibration rule: after the LB-34 staging load run a value may be lowered freely and raised only by a recorded decision citing the measurement; final values are frozen in the release receipt. Named values: alumni writes 20/min per principal and 300/h per tenant (44); payroll 10/10/5 per principal per hour (29); LMS offline preload 10/h and renewals 30/h per principal (69); provider prompts 3 per payer per 10 min, 30 per tenant per min, payouts/mandates 10 per approver per hour (75); barcode lookups 60/min per principal (59). Evidence that changes it: the LB-34 staging load run (150 staff on one address, credential-stuffing test).
- **PROFILE-R1-ENVELOPE** (OWNER-ONLY). PROFILE-R1 approval of FIRST_SCHOOL_PORTAL_V1 and the ADR-007 signed envelope, including TRUST-R1/R2 receipts and signer identities (39 Q1, 80, 08). **Decided value:** Content as amended by LB-05 (LB-10, ADR-007-A1..A7), subject to reconciliation with the second blind LB-06-K14 review (the more conservative outcome stays): 54 rows, or 55 if the reviewer splits enrolment (J-C25), or 46 without the academic policy by 2026-11-06. The receipts are owner acts: TRUST-R1 by 2026-10-30, R1 after the reconciled second review (target 2026-11-06 to 2026-11-13), TRUST-R2 by 2026-11-16, R2 2026-11-20, plus the boot-root and release-approver keys. Until signed, ADR-007 stays Proposed and no row is ENABLED. Stays open, owner-only.
- **O-19-3** (DECIDED). Whether any payment provider operation is ever admitted (19, 25 Q3, 29 Q3, 73, 75). **Decided value:** None in release 1 (manual cash and bank only; provider credentials absent from release environments). A later admission names country, currency, product, version and account, with sandbox and controlled-live receipts, under an OWNER-PROVIDER-001 amendment and OWNER-COMMERCIAL-001 cost ownership.
- **O-75-2** (DECIDED). Is an STK-style prompt a separate admitted operation from the inbound collection? **Decided value:** Yes: two catalogue operations (prompt initiation and inbound collection settlement), each with its own effect cardinality and idempotency.
- **O-75-3** (OWNER-ONLY). Commercial terms, fees and cost owner per provider. **Decided value:** None contracted for release 1; a provider is contracted only after an OWNER-PROVIDER-001 amendment, with cost ownership recorded under OWNER-COMMERCIAL-001 and an owner signature. Stays open, owner-only.
- **O-81-3** (DECIDED-PENDING-EVIDENCE). Are RTO 4 h / RPO 24 h approved? **Decided value:** Evidence-gated targets only: no RPO or RTO statement until 7 green backup nights and one real-artifact restore on the production project; then claimable only while the heartbeat is green (<= 26 h) and the restore receipt is <= 35 days old with paper dual-running; RTO replaced by the measured drill value plus 50 percent. Evidence that changes it: the 7 nights and the restore receipt (earliest about 2026-12-01).
- **OWNER-ONLY-ACTIONS** (OWNER-ONLY). Owner-only actions these decisions depend on (not decidable by an agent). **Decided value:** Money, contracts, counsel, secrets, merges, GitHub billing, naming the school and per-change GE approvals stay the owner's acts, with the dates in the record (first: off-site dump copy by 2026-10-10 21:17 CDT; country by 2026-10-16; legal identity by 2026-10-23; TRUST-R1 by 2026-10-30). Stays open, owner-only.

## Testing Strategy & Quality Gates

- **Unit (Jest)**: `graph-provider-money-messages-identity-policy-helper.spec.ts` covers the operation-separation matrix (six operations by six approvals), the state-machine guard per operation, the identity-preservation rule (same inputs same identity, changed input new intent) and stale-authority checks, all against an isolated `FixtureProvider`.
- **Integration (real PostgreSQL, Docker battery)**: unique `(tenant_id, intent_id)`, marker-before-effect ordering, lease-based dispatch under a killed worker, monotonic provider lifecycle, exact-decimal minor-unit arithmetic with currency CHECKs, and tenant/school/payer predicates.
- **Contract**: OpenAPI regenerated; generated TypeScript and Dart projections fresh; DTOs reject unknown fields and non-string money; money-bearing rows identify their unit (INV-MONEY-009).
- **End-to-end (Playwright)**: portal shows operations disabled in V1, the unknown-state non-actionable control and the denied page; no provider is called.
- **Device (Flutter integration)**: payer prompt screen state handling (requested, awaiting, unknown, failed) on a low-end Android over a throttled network, with offline showing the last known state only; runs when a profile enables the native collection.
- **Load/performance**: 200 concurrent prompts per tenant against the fixture within budget; idempotent replays do not multiply effects.
- **Security**: IDOR on intents, tokens and payouts; wrong-account callbacks; replay; sandbox-to-live substitution; card-number and credential canary scan of logs, rows, snapshots and bundles.
- **Coverage and mutation**: gate 99/99/99/81 not lowered; mutation proofs for deny-before-effect, identity preservation and the no-card-data rule.
- **Gates**: `bash scripts/ci-local-gates.sh`; `node scripts/canonical-backend-verification.mjs run` then `check`; Deno edge tests via `bash scripts/test-edge-functions.sh supabase/functions/<fn>/<test>.ts` for any touched Edge Function; `docker info` first.

## DevSecOps & Supply Chain

- **STRIDE**: Spoofing (forged callback or prompt confirmation), Tampering (changed amount or account after approval), Repudiation (disputed payout or mandate), Information disclosure (card data, phone numbers in logs), Denial of service (prompt floods, provider quota exhaustion), Elevation of privilege (collection approval reused for payout).
- **OWASP mapping**: API1/API5 (object and function authorization per operation), API4 (rate and quota), API6 (sensitive business flows: money movement), API7 (SSRF to provider hosts via allowlist only), API10 (unsafe consumption of provider responses: validate every field), ASVS V2 (authentication), V4 (access control), V9 (communications), V11 (business logic).
- **SAST/semgrep**: rules for float arithmetic on money, provider calls outside the admission helper, `console.log` of provider objects and unchecked Supabase `{ error }` on money paths.
- **Secrets**: provider keys server-side, encrypted, write-only; no provider SDK secret placeholder is treated as configured; rotation per feature 80; fixtures never contain real credentials.
- **Dependencies**: provider SDKs are added per operation only after licence, maintenance and CVE review and lockfile update; official integration paths only (BP-SPAN-0453).
- **SBOM/release**: provider SDK presence is listed in the SBOM but confers no activation; the signed release profile (ADR-007) names the enabled operations.
- **Least privilege**: dispatch workers use a dedicated service path with access only to intent and effect tables; payers act only through payer-authorized routes.

## Code Quality & Consistency

- **Layering**: controller to service to helper; the separation and state rules are pure functions in `graph-provider-money-messages-identity-policy-helper.ts`; provider adapters stay behind the existing gateway services.
- **Reuse (named)**: `exact-decimal.helper`, `provider-whole-unit-amount` (edge shared), `finance-gateway-payments.service`, `mpesa-stk-push.helper`, `momo-request-to-pay.helper`, `stripe-intent-initiation.helper`, `refund-idempotency.helper`, `subscription-collection-lifecycle.helper`, `gateway-credential-rotation-guard`; do not fork money arithmetic.
- **Errors**: registered codes listed in API Requirements; outcome-indeterminate is a first-class typed response. Code names in this spec are working labels; each MUST be registered in `backend/src/common/errors/error-codes.ts` following its existing `DOMAIN.CATEGORY.SPECIFIC` convention (for example `AUTH.TOKEN.EXPIRED`), and the generated clients must pick them up.
- **Naming and caps**: `*.helper.ts`/`*.guard.ts`, service 200 lines, controller 150; the finance module is large, so extraction to declared helper files is expected.
- **Generated code**: untouched.
- **Consistency**: same marker-before-effect, indeterminate-non-repeatable and append-only effect patterns as the existing M-Pesa STK and Stripe refund paths; same decision table shape as features 73 and 76.

## UX Content, Design System & Accessibility

- **Design system**: MUI v7 on web (chips, `Alert`, `Table`); Material 3 on native; money rendered through one shared formatter with symbol and ISO code (INV-MONEY-001).
- **Information architecture**: Finance, then Payment operations; payer app: Fees, then Pay.
- **Copy**: "Check your phone and enter your PIN. We will confirm when your payment arrives." for prompts; "We are checking with your provider. Please do not pay again." for unknown; "This payment method is not available for your school yet." when denied; never "Paid" until settlement is confirmed.
- **Localisation/RTL**: message catalogues, no concatenation, locale-aware amounts via fixtures, E.164 phone input with country selector; English only in V1; logical CSS for RTL.
- **Responsive/low-bandwidth**: payer screen under 40 KB, no images, polls with backoff, works on 3G; last-known-state caching in memory only (no money response in the service worker).
- **WCAG 2.2 AA tests**: axe checks, TalkBack and VoiceOver reading of amount, currency and state, 48 dp touch targets on native, contrast checks, no timeout without warning.

### FR-016 — School provider decisions (J196, PROVISIONAL)
Named duties (never issued before; the retired `finance.governance.provider.*` ids stay retired): `finance.provider_decision.draft` and `finance.provider_decision.publish` require a proven second factor; support sessions and foreign scopes are refused.
AC1: list, draft and publish from a school menu, choosing from lists and typing no record id. A draft changes nothing; publishing by a second person writes the one decision the money gates read (`provider_operation_decisions`), for that school and operation only. Absence means denied. A decision switches no live provider on.
AC2: one publisher revokes at once with a kept reason shown on the screen; the gate denies on the next read. A revoked or expired decision stops new mandates and new collections at once; stopping, cancelling or revoking an existing mandate stays possible, since that only reduces what is collected. Undoing a revoke is a new draft and a second person.
Requirement ids are pending registration (ledger BM-242); every operation is off every release list.

## Compliance & Data Governance

- **Data classes**: payer names and phone numbers (personal), account references (confidential), amounts (financial), provider tokens (secret-bearing); no card data class exists in BrightPath.
- **Lawful basis and consent**: mandates and tokenization need explicit payer consent recorded with version and time; prompts follow the payer's initiated action; counsel sets bases in LB-08.
- **Retention and deletion**: financial records follow statutory retention; tokens are deleted on payer revocation; phone numbers are minimised in logs and exports.
- **Subject access/export**: payer self-service views use payer-authorized routes; exports follow feature 74.
- **Cross-border transfer**: each provider decision records residency and transfers; none assumed.
- **Processor obligations**: payment providers are processors (or independent controllers) listed per decision with contract references; no contract, no operation.
- **Audit trail**: all transitions and denials audited with decision id; two-person approval recorded for payouts and mandates.

## Documentation & Support

- **API docs**: Swagger for every endpoint, including the indeterminate outcome response and idempotency semantics.
- **Guides**: finance guide "Understanding payment states" and payer help "My payment is pending"; operator guide for admission decisions.
- **Runbooks**: disable a provider operation, reconcile unknown outcomes, duplicate-prompt complaint, revoke a mandate, rotate credentials, sandbox-to-live cutover checklist.
- **Release notes**: state that only manual cash and bank recording are available in the controlled first-school release.
- **Training/support**: support never asks for PINs or card numbers; escalation route for stuck payments.

## Blueprint Reconciliation

Blueprint span: `BP-SPAN-0709` (candidate `BP-CAND-0450`, accepted), the source of the four atomic requirements `BP-BLUEPRINT-0450-{MANDATE,PAYOUT,PROMPT,TOKENIZE}-001` (all `APPROVED_REQUIREMENT` preparer labels; `canonical_blueprint_admission: false`).

| # | Blueprint statement | Conflicts with | Resolution |
|---|---------------------|----------------|------------|
| 1 | BP-SPAN-0709: refund, payout, recurring mandate, card tokenization, mobile prompt and inbound collection are different operations | Existing code treats M-Pesa initiation as one collection flow (STK push, pending payment, webhook settlement) | OPEN: the split between "mobile prompt" and "inbound collection" for STK-style rails needs a catalogue decision. Decision id: LB-09 operation catalogue / OWNER-PROVIDER-001 |
| 2 | BP-SPAN-0709: raw card or provider credentials never enter clients/logs/stores | Edge Functions and legacy settings paths historically handled gateway secrets | RESOLVED: server-side encrypted write-only custody (feature 73); no PAN storage; canary test (FR-011) |
| 3 | The ACs say "Real values/provider behavior remain unresolved inputs" | The release profile V1 section 8: payments provider "None" | RESOLVED: evidence is fixture-only; nothing is enabled |
| 4 | Candidate wording lists M-Pesa as an example | CLAUDE.md rule 7: named providers are candidates | RESOLVED: no provider is assumed |
| 5 | Chapter 9 exact-money state machine is canonical (BP-SPAN-0707) | INV-MONEY-* clauses and existing exact-decimal helpers | RESOLVED: the state machine reuses them; no new money arithmetic is introduced |

## Acceptance Criteria (Gherkin)

### US-75.1 — Recurring mandate is its own operation

#### Scenario: Recurring mandate advances only when admitted and keeps identity (BP-BLUEPRINT-0450-MANDATE-AC-001)
*   **Given** an isolated approved recurring-mandate fixture
*   **When** a valid exact mandate operation is created, its response is lost and the client retries with the same `intent_id`
*   **Then** it progresses only through its declared states and keeps one intent and one effect identity
*   **And** with only collection enabled the mandate is denied before any effect
*   **And** a wrong provider, account or scope, or stale authority, denies it

### US-75.2 — Payout is its own operation

#### Scenario: Payout advances only when admitted and keeps identity (BP-BLUEPRINT-0450-PAYOUT-AC-001)
*   **Given** an isolated approved payout fixture
*   **When** a valid exact payout is created and its response is lost
*   **Then** it progresses only through declared states and keeps its original identity
*   **And** with only collection enabled it denies before effect
*   **And** a wrong provider, account or scope, or stale authority, denies it

### US-75.3 — Mobile payment prompt is its own operation

#### Scenario: Mobile payment prompt advances only when admitted and sends no duplicate (BP-BLUEPRINT-0450-PROMPT-AC-001)
*   **Given** an isolated approved mobile-payment-prompt fixture
*   **When** a valid exact prompt is requested and the post-send response is lost
*   **Then** it progresses only through declared states, remains indeterminate (not repeatable) and sends exactly one prompt
*   **And** with only collection enabled it denies before the prompt is sent
*   **And** a wrong provider, account or scope, or stale authority, denies it

### US-75.4 — Card tokenization is its own operation

#### Scenario: Card tokenization advances only when admitted and stores no card data (BP-BLUEPRINT-0450-TOKENIZE-AC-001)
*   **Given** an isolated approved card-tokenization fixture and a seeded card-number canary
*   **When** a valid exact tokenization is requested and its response is lost
*   **Then** it progresses only through declared states and keeps its original identity
*   **And** with only collection enabled it denies before effect
*   **And** a wrong provider, account or scope, or stale authority, denies it
*   **And** the canary appears in no log, store or client artifact

### US-75.5 — One operation proof never admits another

The four scenarios above each include the "only collection enabled" denial; US-75.5 is satisfied when those four pass against the shared helper in the finance, communication and auth modules, and no additional scenario is required by the ac_map.

---

## Test Coverage Map

All rows below are generated from the ac_map of each graph task; D1 rows use the specification trace, D2 rows the pure policy helper spec, D3 rows the domain modules, D4 rows the API surface and D5 rows the acceptance spec.

| Scenario | Task | Requirement | AC | Executable anchor |
|---|---|---|---|---|
| Recurring mandate advances only when admitted and keeps identity | PRODUCT-D1-BPB-PROVIDER-MONEY-MESSAGES-IDENTITY | BP-BLUEPRINT-0450-MANDATE-001 | BP-BLUEPRINT-0450-MANDATE-AC-001 | `SPEC-CASE requirement-trace` |
| Payout advances only when admitted and keeps identity | PRODUCT-D1-BPB-PROVIDER-MONEY-MESSAGES-IDENTITY | BP-BLUEPRINT-0450-PAYOUT-001 | BP-BLUEPRINT-0450-PAYOUT-AC-001 | `SPEC-CASE requirement-trace` |
| Mobile payment prompt advances only when admitted and sends no duplicate | PRODUCT-D1-BPB-PROVIDER-MONEY-MESSAGES-IDENTITY | BP-BLUEPRINT-0450-PROMPT-001 | BP-BLUEPRINT-0450-PROMPT-AC-001 | `SPEC-CASE requirement-trace` |
| Card tokenization advances only when admitted and stores no card data | PRODUCT-D1-BPB-PROVIDER-MONEY-MESSAGES-IDENTITY | BP-BLUEPRINT-0450-TOKENIZE-001 | BP-BLUEPRINT-0450-TOKENIZE-AC-001 | `SPEC-CASE requirement-trace` |
| Recurring mandate advances only when admitted and keeps identity | PRODUCT-D2-BPB-PROVIDER-MONEY-MESSAGES-IDENTITY | BP-BLUEPRINT-0450-MANDATE-001 | BP-BLUEPRINT-0450-MANDATE-AC-001 | `JEST-CASE backend/src/common/graph-provider-money-messages-identity-policy-helper.spec.ts::providerOperationSeparationPolicy BP-BLUEPRINT-0450-MANDATE-AC-001 Recurring mandate advances only when admitted and keeps identity` |
| Payout advances only when admitted and keeps identity | PRODUCT-D2-BPB-PROVIDER-MONEY-MESSAGES-IDENTITY | BP-BLUEPRINT-0450-PAYOUT-001 | BP-BLUEPRINT-0450-PAYOUT-AC-001 | `JEST-CASE backend/src/common/graph-provider-money-messages-identity-policy-helper.spec.ts::providerOperationSeparationPolicy BP-BLUEPRINT-0450-PAYOUT-AC-001 Payout advances only when admitted and keeps identity` |
| Mobile payment prompt advances only when admitted and sends no duplicate | PRODUCT-D2-BPB-PROVIDER-MONEY-MESSAGES-IDENTITY | BP-BLUEPRINT-0450-PROMPT-001 | BP-BLUEPRINT-0450-PROMPT-AC-001 | `JEST-CASE backend/src/common/graph-provider-money-messages-identity-policy-helper.spec.ts::providerOperationSeparationPolicy BP-BLUEPRINT-0450-PROMPT-AC-001 Mobile payment prompt advances only when admitted and sends no duplicate` |
| Card tokenization advances only when admitted and stores no card data | PRODUCT-D2-BPB-PROVIDER-MONEY-MESSAGES-IDENTITY | BP-BLUEPRINT-0450-TOKENIZE-001 | BP-BLUEPRINT-0450-TOKENIZE-AC-001 | `JEST-CASE backend/src/common/graph-provider-money-messages-identity-policy-helper.spec.ts::providerOperationSeparationPolicy BP-BLUEPRINT-0450-TOKENIZE-AC-001 Card tokenization advances only when admitted and stores no card data` |
| Recurring mandate advances only when admitted and keeps identity | PRODUCT-D3-BPB-PROVIDER-MONEY-MESSAGES-IDENTITY | BP-BLUEPRINT-0450-MANDATE-001 | BP-BLUEPRINT-0450-MANDATE-AC-001 | `JEST-CASE backend/src/finance/subscription-collection-lifecycle.helper.spec.ts::subscription-collection-lifecycle recurring mandate advances only through declared states, keeps identity after response loss and denies when only collection is enabled` |
| Payout advances only when admitted and keeps identity | PRODUCT-D3-BPB-PROVIDER-MONEY-MESSAGES-IDENTITY | BP-BLUEPRINT-0450-PAYOUT-001 | BP-BLUEPRINT-0450-PAYOUT-AC-001 | `JEST-CASE backend/src/finance/finance-bank.service.spec.ts::FinanceBankService payout advances only through declared states, keeps identity after response loss and denies before effect when only collection is enabled` |
| Mobile payment prompt advances only when admitted and sends no duplicate | PRODUCT-D3-BPB-PROVIDER-MONEY-MESSAGES-IDENTITY | BP-BLUEPRINT-0450-PROMPT-001 | BP-BLUEPRINT-0450-PROMPT-AC-001 | `JEST-CASE backend/src/finance/finance-gateway-payments.service.spec.ts::FinanceGatewayPaymentsService retains an ambiguous post-send timeout as unknown and blocks a duplicate STK push` |
| Card tokenization advances only when admitted and stores no card data | PRODUCT-D3-BPB-PROVIDER-MONEY-MESSAGES-IDENTITY | BP-BLUEPRINT-0450-TOKENIZE-001 | BP-BLUEPRINT-0450-TOKENIZE-AC-001 | `JEST-CASE backend/src/finance/stripe-intent-initiation.helper.spec.ts::stripe-intent-initiation card tokenization advances only through declared states, keeps identity after response loss and stores no card data` |
| Recurring mandate advances only when admitted and keeps identity | PRODUCT-D4-BPB-PROVIDER-MONEY-MESSAGES-IDENTITY | BP-BLUEPRINT-0450-MANDATE-001 | BP-BLUEPRINT-0450-MANDATE-AC-001 | `JEST-CASE backend/src/finance/finance-subscriptions.controller.spec.ts::FinanceSubscriptionsController rejects a recurring mandate request for a wrong provider, account, scope or stale authority` |
| Payout advances only when admitted and keeps identity | PRODUCT-D4-BPB-PROVIDER-MONEY-MESSAGES-IDENTITY | BP-BLUEPRINT-0450-PAYOUT-001 | BP-BLUEPRINT-0450-PAYOUT-AC-001 | `JEST-CASE backend/src/finance/finance-bank-accounts.controller.spec.ts::FinanceBankAccountsController rejects a payout for a wrong provider, account or scope or stale authority` |
| Mobile payment prompt advances only when admitted and sends no duplicate | PRODUCT-D4-BPB-PROVIDER-MONEY-MESSAGES-IDENTITY | BP-BLUEPRINT-0450-PROMPT-001 | BP-BLUEPRINT-0450-PROMPT-AC-001 | `JEST-CASE backend/src/finance/finance-gateway-payments.controller.spec.ts::FinanceGatewayPaymentsController denies a mobile payment prompt before sending when only collection is enabled` |
| Card tokenization advances only when admitted and stores no card data | PRODUCT-D4-BPB-PROVIDER-MONEY-MESSAGES-IDENTITY | BP-BLUEPRINT-0450-TOKENIZE-001 | BP-BLUEPRINT-0450-TOKENIZE-AC-001 | `JEST-CASE backend/src/finance/finance-gateway-config.controller.spec.ts::FinanceGatewayConfigController denies card tokenization before effect when only collection is enabled` |
| Recurring mandate advances only when admitted and keeps identity | PRODUCT-D5-BPB-PROVIDER-MONEY-MESSAGES-IDENTITY | BP-BLUEPRINT-0450-MANDATE-001 | BP-BLUEPRINT-0450-MANDATE-AC-001 | `JEST-CASE backend/src/common/graph-provider-money-messages-identity-acceptance.spec.ts::provider money messages identity acceptance BP-BLUEPRINT-0450-MANDATE-AC-001 Recurring mandate advances only when admitted and keeps identity` |
| Payout advances only when admitted and keeps identity | PRODUCT-D5-BPB-PROVIDER-MONEY-MESSAGES-IDENTITY | BP-BLUEPRINT-0450-PAYOUT-001 | BP-BLUEPRINT-0450-PAYOUT-AC-001 | `JEST-CASE backend/src/common/graph-provider-money-messages-identity-acceptance.spec.ts::provider money messages identity acceptance BP-BLUEPRINT-0450-PAYOUT-AC-001 Payout advances only when admitted and keeps identity` |
| Mobile payment prompt advances only when admitted and sends no duplicate | PRODUCT-D5-BPB-PROVIDER-MONEY-MESSAGES-IDENTITY | BP-BLUEPRINT-0450-PROMPT-001 | BP-BLUEPRINT-0450-PROMPT-AC-001 | `JEST-CASE backend/src/common/graph-provider-money-messages-identity-acceptance.spec.ts::provider money messages identity acceptance BP-BLUEPRINT-0450-PROMPT-AC-001 Mobile payment prompt advances only when admitted and sends no duplicate` |
| Card tokenization advances only when admitted and stores no card data | PRODUCT-D5-BPB-PROVIDER-MONEY-MESSAGES-IDENTITY | BP-BLUEPRINT-0450-TOKENIZE-001 | BP-BLUEPRINT-0450-TOKENIZE-AC-001 | `JEST-CASE backend/src/common/graph-provider-money-messages-identity-acceptance.spec.ts::provider money messages identity acceptance BP-BLUEPRINT-0450-TOKENIZE-AC-001 Card tokenization advances only when admitted and stores no card data` |

---

## Agent implementation request

Copy when asking an agent to implement this feature (`@` this file):

```text
Implement Feature 75 from @features/feature-75-provider-money-messages-identity.md on branch `feature/75-provider-money-messages-identity`.

Follow layer order: D2 pure policy helper (backend/src/common/graph-provider-money-messages-identity-policy-helper.ts + spec) -> D3 finance, communication and auth modules -> D4 API contract, DTOs, OpenAPI, portal and Flutter screens -> D5 acceptance spec.
Map every Gherkin scenario in the Test Coverage Map to its anchor; make each anchor exist and pass in its canonical check (Docker-backed backend battery; run then check `node scripts/canonical-backend-verification.mjs`).
Rules: each operation is admitted separately; deny before effect; marker before effect; replay identity binds every effect-defining input; exact minor units with explicit currency, no float; no raw card or credential in clients, logs or stores; tenant and school predicates on every query; DTO + Swagger; migrations only; no hand-edited generated clients; fixtures only, never a real provider call.
Do not enable any provider operation for FIRST_SCHOOL_PORTAL_V1; do not implement behavior not in this spec.
```

### Declared implementation files

These exact paths are this feature's `implementation_paths` in `features/anchors/BPB-PROVIDER-MONEY-MESSAGES-IDENTITY.json`. The catalogue rebind adds them, with the test files under `new_paths`, to the named task's write paths (graph write scopes are exact files, so a file not listed here or in `new_paths` cannot be written). New logic goes in the named helper files so services stay within 200 lines, controllers 150 and portal files 300. If the implementation needs a file that is not listed, stop and request a catalogue rebind; do not write outside the declared paths.

- `PRODUCT-D3-BPB-PROVIDER-MONEY-MESSAGES-IDENTITY`: `backend/src/finance/provider-money-messages-identity.controller.ts`, `backend/src/finance/provider-money-messages-identity.helper.ts`, `backend/src/finance/dto/provider-money-messages-identity.dto.ts`

---

## Definition of Done

- [ ] every anchor implemented and passing in its canonical check (D1 to D5 rows of the Test Coverage Map)
- [ ] migrations applied and reversible; OpenAPI + generated TypeScript and Dart clients regenerated and fresh
- [ ] isolation / authorization negative tests pass (other tenant, other school, other payer, wrong account)
- [ ] UX states (loading, empty, error, denied, offline, unknown) + accessibility verified; docs and living reference updated
- [ ] graph product completion recorded; release-profile status updated (operations stay disabled)
- [ ] negative matrix proves zero provider calls for denied operations; canary proves zero card data
- [ ] mutation proof (revert, watch fail, restore, watch pass) retained for the separation rule
- [ ] the "at most one non-terminal prompt per payer, obligation and account" constraint and every limiter proven under burst with a counter shared across two instances; limiter-store failure proven to dispatch nothing
- [ ] every new tenant-scoped table (`operation_intents`, `operation_effects`, `payment_methods_tokens`, `mandates`, `payouts`) carries `tenant_id` and `organization_id` with composite same-scope FKs, proven by a cross-tenant FK insert that fails

---

## Out of Scope

- Collecting, settling and reconciling inbound payments end to end (finance collection feature) and the exact-money state machine itself.
- Provider credential custody and OAuth ([feature-73-provider-custody.md](feature-73-provider-custody.md)).
- Inbound provider callbacks and tenant outbound webhooks ([feature-76-provider-webhook-delivery.md](feature-76-provider-webhook-delivery.md)).
- Choosing, contracting or paying a provider; fee schedules; cost ownership; production merchant accounts (owner decisions).
- The communication moderation, consent and authentication ceremony requirements themselves.
- Card-data custody (PCI scope) beyond provider-hosted tokenization.

## Release Status

| Row | FIRST_SCHOOL_PORTAL_V1 | Waiting on |
|-----|------------------------|------------|
| `BP-BLUEPRINT-0450-MANDATE-001`, `-PAYOUT-001`, `-PROMPT-001`, `-TOKENIZE-001` | Disabled (`FULL_SCOPE_PROPOSAL_UNAPPROVED`) | A later profile; OWNER-PROVIDER-001; LB-09 catalogue |
| `BP-PAYMENT-INITIATE-001`, `BP-PAYMENT-CALLBACK-001`, `BP-PAYMENT-RECONCILE-001` | Disabled in profile list C | OWNER-PROVIDER-001; provider evidence |
| `BP-COMMS-PROVIDER-CHANNEL-001` | Disabled in profile list C | OWNER-PROVIDER-001 |
| `BP-INT-PROVIDER-001` | Control prerequisite, referenced and never enabled | Feature 73 and LB-06 review |
| Post-launch | Per-operation provider admission, one provider at a time | Provider contracts, sandbox and controlled-live receipts |

**Activation blockers from the register (generated).** 4 of the 4 owned rows carry at least one `PENDING` global cell (table under Requirements); each such row stays unapprovable and unactivatable until its cells are dispositioned (BP-GLOBAL-AC-013). `FIRST_SCHOOL_PORTAL_V1` is a DRAFT, unapproved profile with activation state `NOT_LISTED`, so a list-A row is only "proposed ENABLED (draft, unapproved)" until PROFILE-R1 approval and the ADR-007 signed envelope admit it; nothing in this file is ENABLED today.

## Masterpiece Conformance

Guiding question: if this spec is followed strictly, does it produce the PRODUCTION-COMPLETE outcome defined in `docs/architecture/MASTERPIECE_WORKFLOW.md`? For `FIRST_SCHOOL_PORTAL_V1` the outcome is that refund, payout, recurring mandate, tokenization and mobile prompt are unreachable, manual cash and bank recording is unaffected, and the separation rule is proven with fixtures so a later profile can admit exactly one operation at a time. PRODUCTION-COMPLETE means that denial is observed in production.

### 1. Specification integrity

- **Evidence this spec is the correct, current, complete-enough expression**: it covers all four D1 ac_map entries from the verbatim BP-SPAN-0709, the `BP-INT-PROVIDER-001` operation-decision contract (BP-SPAN-0694), INV-MONEY and INV-CONC clauses, profile section 8 (no payment provider) and OWNER-PROVIDER-001, and the live finance code facts (STK push, unknown-outcome handling, refunds, settlement headroom). The one real ambiguity (prompt versus collection) is recorded as OPEN with a decision id.
- **Falsifiers**: the owner enables a payment provider before the catalogue exists; a provider's real API cannot support a stable intent identity (then FR-002 needs a provider-specific reconciliation contract); the independent review finds that "mobile prompt" and "inbound collection" cannot be separated for a rail; counsel requires PCI-scope controls not contemplated here.

### 2. Implementation conformance

| Requirement | Acceptance criterion | Decision | Implementation boundary | Independent evidence | Production signal | Recovery control |
|-------------|----------------------|----------|-------------------------|----------------------|-------------------|------------------|
| 0450-MANDATE | 0450-MANDATE-AC-001 | FR-001, FR-002, FR-009 | D2 helper; D3 subscription lifecycle; D4 subscriptions API | Fixture state-machine, response-loss and collection-only denial tests | `operation_admission_denied_total`, `duplicate_intent_total` | Mandate revoke, per-operation flag off |
| 0450-PAYOUT | 0450-PAYOUT-AC-001 | FR-003, FR-004, FR-009 | D3 finance bank service; D4 bank accounts API | Same matrix for payouts | Same, plus approval-bypass alert | Payout cancel before dispatch, flag off |
| 0450-PROMPT | 0450-PROMPT-AC-001 | FR-005, FR-006, FR-009 | D3 gateway payments service; D4 gateway controller | Duplicate-prompt and indeterminate-outcome tests | `operation_indeterminate_total` | Provider status reconcile, flag off |
| 0450-TOKENIZE | 0450-TOKENIZE-AC-001 | FR-007, FR-008, FR-011 | D3 Stripe intent helper; D4 gateway config | Canary scan for card data, matrix | Card-data canary (zero) | Token revoke, flag off |

Detected by the signals above; contained by profile gating, per-operation flags and provider kill switches; reversed by disabling flags with additive tables kept and unknown outcomes reconciled first.

### 3. Completion path

- **IMPLEMENTED**: every D2 to D5 anchor exists as code in the declared files.
- **VERIFIED**: anchors pass in the canonical battery on the exact tree with mutation proofs; touched Edge Functions pass their Deno tests.
- **CODE-CONVERGED**: frozen zero anchor and the INV-VERIFY-053 stopping condition (MASTERPIECE_WORKFLOW.md) at the unchanged commit H.
- **RELEASE-READY**: artifact, migrations, configuration, runbooks and security evidence ready; profile lists the four operations disabled.
- **PRODUCTION-COMPLETE**: deployed; operation routes verified denied in production; no provider traffic; observation window clean; follow-ups owned.
- **FIXED-NOT-LIVE** owner actions to name: provider contracts and merchant accounts (OWNER-PROVIDER-001, OWNER-COMMERCIAL-001); LB-09 catalogue entries; any Edge Function deployment. None may be reported closed until recorded.

**Observation window (cross-spec convention).** For `FIRST_SCHOOL_PORTAL_V1` the controlled-release observation window is 28 days from S3 (the first qualifying teaching day under LB-06-F13, planning 2027-01-11) to S3+28, with paper dual-running and the solo on-call of OWNER-OPS-001-ONCALL; for a row that profile does not enable, PRODUCTION-COMPLETE means the server denial proof stays healthy through that window. A later profile names its own window in its approved profile (planning default 28 days). Platform RPO/RTO follow the OWNER-OPS-001-TARGETS evidence gate (README cross-spec conventions).

## PROVISIONAL 2026-12-29: operation decision lifecycle (J196)

- **FR-033** (PROVISIONAL): A holder of `finance.provider_decision.draft` with second factor MAY draft a money operation decision for a granted school; a different holder of `finance.provider_decision.publish` publishes it; a publisher MAY revoke it once; a change is a new decision. Lists hold 100 at most. This route drafts `SANDBOX` decisions only: no source names who may admit a `LIVE` money operation, so `LIVE` is refused until ruled. Sandbox decisions never establish live gateway readiness. Messaging and identity decisions have no writer yet.
  - J196 AC2: Refuse account-length numbers in connector references and free text before writing, including grouped digits. PROVISIONAL: eight or more decimal digits in a field are unsafe. Show an alias instead of the account reference and never return raw actor IDs.
