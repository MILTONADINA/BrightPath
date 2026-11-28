# Provider callback ingress: where each provider callback enters, measured (2026-11-28)

Base commit: `b241d84c89` (branch `fix/provider-callbacks-enter-nestjs-20261128`, a copy of the batch 21
integration clone). `origin/dev` had moved by six commits (`40b0968fb1`, ADR-012 amendment A1 draft docs, a
Flutter draft test and a corpus-contract reseal). The merge stopped on a conflict in the sealed, generated
file `scripts/masterpiece/corpus-contract.json`, which is outside this job's write lanes and is resealed by
its own script at integration; the merge was aborted and this work is on `b241d84c89`. None of the six
commits touches a provider callback path.

This record is the measurement step. It was written before any code change. Decision O-55-6 is applied as
written and is not re-decided here.

## 1. The governing text

Feature 55 (`features/feature-55-api-provider-observability.md`):

- FR-001 (line 59): "Each explicitly admitted provider callback operation MUST have its own catalogue identity
  and a versioned contract covering canonical request and signature bytes, algorithm and key rotation,
  timestamp/nonce/replay window, payload bounds, tenant and account routing, environment routing,
  idempotency, status and reconciliation, late/duplicate/conflicting callbacks, privacy, and
  disable/recovery."
- FR-002 (line 60): "Signature verification MUST use the raw bytes where the provider contract requires them,
  with constant-time, format-strict comparison; wrong signed bytes, key, account, environment, routing or an
  invalid replay (timestamp outside the window, reused nonce) MUST deny before durable acceptance and MUST
  NOT reveal which check failed."
- FR-003 (line 61): "A callback MAY be unauthenticated by any BrightPath user while still requiring strong
  provider authentication; public-route metadata MUST NOT bypass that contract or act as release authority."
- FR-004 (line 62): "The handler MUST durably record (and reconcile where required) the provider event before
  returning the provider-appropriate acknowledgement ... A crash before the durable receipt MUST NOT yield a
  success acknowledgement; a retry after the durable receipt MUST observe the same event and outcome."
- FR-005 (line 63): "A legitimately authenticated duplicate provider event MUST be acknowledged with its
  retained idempotent result and MUST produce no second effect, according to that provider's contract; a
  late or conflicting callback MUST be recorded and routed to reconciliation, never applied blindly."
- O-55-6 (line 309, DECIDED): "NestJS owns raw-byte verification and the durable receipt; no edge function is
  deployed to the new projects (LB-31 amendment 2) and the settle route is absent from the release build;
  each provider path is rebuilt under FR-001..FR-005 only when a profile admits it; the route-scan test
  enumerates the six entry points by name."
- Assumptions (line 85): "Release 1 has no payment, SMS, WhatsApp or push provider (OWNER-PROVIDER-001
  Option A ...) ... no provider callback is enabled in V1; `BP-PAYMENT-CALLBACK-001` and
  `BP-COMMS-PROVIDER-CHANNEL-001` are disabled (FIRST_SCHOOL_PORTAL_V1 list C)."
- Assumptions (line 86): "Existing provider-specific code (M-Pesa result handling in `financial/` and
  `finance/`, WhatsApp claim in `settings/`) stays disabled and is not re-specified here; it must satisfy this
  contract before any profile enables it."
- Owner decisions (line 280): "Provider contracts for any payment or SMS provider are OPEN and a separate
  profile."
- Current-state inventory (line 290): each legacy entry point "MUST either be brought under FR-001..FR-005
  ... before any profile enables its operation, or stay undeployed/denied".
- Out of Scope (line 541): "Provider-specific contract values (M-Pesa, MTN MoMo, Airtel Money, Stripe, SMS
  gateways) — provider features".
- API Requirements (line 158): "Errors are typed and non-revealing (`PROVIDER.CALLBACK.REJECTED` for every
  verification failure ...) ... All request and response bodies use DTOs (Feature 53) except the raw callback
  body, which is verified before parsing."

Feature 73 (`features/feature-73-provider-custody.md`): it has no callback FR of its own. The matching rows
are FR-011 (line 87: "A retained Edge Function MUST have a stable release ID, an explicit caller set limited
to the backend and named providers, tenant and effect gates, and MUST NOT be a client business-data
shortcut.") and its copy of O-55-6 (line 321, same text as feature 55 line 309).

Feature 76 (`features/feature-76-provider-webhook-delivery.md`):

- FR-009 (line 67): "Inbound provider webhooks MUST NOT be treated as this tenant feature; they MUST use their
  provider's own raw-body authentication, account/tenant correlation and settlement/delivery reconciliation
  contract."
- FR-010 (line 68): "A tenant outbound-webhook signature MUST NOT be accepted by, or usable to correlate, any
  inbound provider callback endpoint; the two secret spaces and code paths MUST be disjoint."
- FR-011 (line 69): "Before activation of any provider or webhook operation, independent tests MUST cover
  wrong environment/account/tenant, credential/key rotation, signature canonicalization, replay, SSRF,
  duplicate/reordered/late callbacks, callback-before-request, timeout after effect ..."
- FR-012 (line 70): "Those tests MUST exercise the exact allowed sandbox ... without causing unauthorized real
  effects".
- Line 117: "`FIRST_SCHOOL_PORTAL_V1` enables no tenant webhook and no inbound payment callback".

## 2. The NestJS ingress that exists today

Three NestJS intake routes exist. None is wired to a real provider.

A. Feature 55 primitive, `POST /integrations/callbacks/:providerOperation`
(`backend/src/integrations/provider-callback.controller.ts:37-93`).

- Catalogue: two contracts only, `resend.email.delivery-status` (`svix-v1`) and the synthetic
  `fixture.payment.settlement` (`bp-fixture-hmac-sha256-v1`), both `enabled: false`
  (`backend/src/integrations/provider-callback-contract.helper.ts:73-130`). The header comment (lines 21-24)
  says the fixture scheme "is not any real provider's scheme and is never wired to a live provider".
- Admission before any read: code catalogue + profile port (`provider-callback.service.ts:123-134`), then the
  migration-controlled `provider_operation_contracts` row (`provider-callback.service.ts:136-156`). Default
  profile port is `NoProviderCallbackProfile` (line 69), so every operation answers
  `RELEASE.OPERATION.DISABLED`.
- Raw bytes: the controller passes `req.body` (a route-scoped raw parser, per the controller comment at
  lines 28-29); the verifier refuses anything that is not a non-empty `Buffer` within `payloadMaxBytes`
  (`provider-callback-verifier.helper.ts:151-154`).
- Signature: HMAC-SHA256 over the contract's canonical bytes (`header:...` tokens joined with `.` then the raw
  body, lines 95-110), constant-time compare against every presented signature (lines 184-198).
- Secret source per tenant: `provider_callback_accounts` rows for the operation (`tenant_id`,
  `organization_id`, `provider_account_ref`, `environment`, `key_refs`), at most 100
  (`provider-callback-routing.helper.ts:24-35`), resolved to secrets through `ProviderCallbackKeyPort`
  (lines 40-45). The default key port is `NoProviderCallbackKeys` (`provider-callback.service.ts:68`): no
  secret custody is bound.
- Timestamp tolerance: `replayWindowSeconds` 300 for both contracts (`provider-callback-contract.helper.ts:88,
  120`), checked at `provider-callback-verifier.helper.ts:173-176`.
- Tenant: from the routed account row whose key verified the signature; two matching routes is
  `ambiguous_routing` (`provider-callback-verifier.helper.ts:199-202`). The body is never read for routing.
- Dedup / replay key: (provider_operation, provider_account_ref, environment, provider_event_id), looked up
  with the routed tenant and school (`provider-callback-receipt-store.helper.ts:70-89`); a byte-identical
  re-delivery with a seen nonce is a replay, same bytes a duplicate, different bytes a conflict
  (`provider-callback-receipt.helper.ts:8`, decision at lines 59-63).
- Durable receipt: `provider_callback_receipts` row plus an `audit_logs` fact in one transaction
  (`provider-callback-receipt-store.helper.ts:103-129`, `provider-callback.service.ts:164-173`); a store
  failure is the retryable `PROVIDER.CALLBACK.UNAVAILABLE`, never a success ack (lines 182-184).
- Settlement: none. "V1 binds no effect port: the event waits for reconciliation and is never applied
  blindly" (`provider-callback-receipt-store.helper.ts:116-118`). Every receipt is `RECEIVED`.
- Rate limit: layered `AbuseBudgetService.reserve` per origin before the receipt
  (`provider-callback.controller.ts:76-85`).

B. Feature 19 finance-collection intake, `POST /payments/providers/:operationId/callbacks`
(`backend/src/finance-collection/provider/provider-callback.controller.ts:41-71`).

- "Accept one signed provider callback as evidence (never settlement by itself)" (line 57); raw bytes only
  (lines 65-68); `@Throttle` medium 60 per 10 s (line 53).
- No adapter is wired: "No adapter is wired by default (no live keys, no approved provider), so resolution
  fails closed" (`provider-adapter.registry.ts:11-17`); the admission register is empty
  (`provider-admission.register.ts:58-62`).
- An adapter whose scheme is not a raw-byte signature is refused: "A static shared-secret token, basic auth
  or an IP allowlist authenticates nothing about the bytes and is refused"
  (`provider-adapter.interface.ts:10-23`, check at `provider-adapter.registry.ts:41`).
- Settlement exists behind it (`provider-settlement.service.ts`, amounts as exact decimal strings, line 18),
  reached only through admitted intents and reconcile.

C. Feature 09 communication status intake, `POST /internal/communication/provider-callback/:provider`
(`backend/src/communication/provider-callback/comm-provider-callback.controller.ts:37-62`).

- Default verifier registry is `NoConfiguredProviderStatusVerifiers` ("no provider is enabled, so no callback
  can be verified", `backend/src/communication/communication.module.ts:146-150`); every callback is refused
  with `COMM_PROVIDER_CALLBACK_UNVERIFIED` (`comm-provider-callback.service.ts:57-58, 98-103`).
- Finding (not changed here): the handler binds `@Body() body: CommProviderCallbackBodyDto`
  (`comm-provider-callback.controller.ts:52`), so the global validation pipe parses and validates the body
  before the raw-byte verifier runs. Feature 55 line 158 requires the raw callback body to be "verified
  before parsing". Nothing is written before verification, so this is an ordering defect, not a write.

Mutation proofs run on primitive A (each file restored with `git show HEAD:<path> > <path>`, tree clean after):

- Signature check removed (`provider-callback-verifier.helper.ts`, the constant-time compare replaced by an
  always-true hit): 6 failed, 48 passed, including "FR-002 denies wrong key, wrong account, wrong environment
  and invalid replay".
- Dedup removed (`provider-callback-receipt-store.helper.ts`, the existing receipt ignored): 5 failed, 49
  passed, including "FR-005 acknowledges a genuine duplicate with the retained result and no second effect".
- Tenant taken from the body (`provider-callback-receipt-store.helper.ts`, receipt `tenant_id` read from a
  `tenant_id` field in the raw JSON): 54 passed, 54 total. No test sends a signed body that names another
  tenant, so this guard has no falsifier today (gap; see section 5).

## 3. Per provider and per legacy entry point

Legend for "NestJS ingress under the contract": whether a route exists that a real provider could be pointed
at today with FR-001..FR-005 satisfied.

### Stripe (legacy entry point `supabase/functions/stripe-webhook`)

- Edge path today: Stripe signature checked in the Edge function with tenant signing secrets
  (`supabase/functions/stripe-webhook/tenant-signing-secret.ts`), dedup in `dedup-tenant.ts`, then settlement
  through the backend's service-role routes `/internal/stripe/{reserve-subscription,reconcile-subscription,
  apply-financial-effect}` (`supabase/functions/_shared/canonical-stripe-settlement.ts:54-58`).
- NestJS side: `StripeSettlementController` (`backend/src/finance/stripe-settlement.controller.ts:13-43`),
  `ServiceRoleBearerGuard`, `@Public()`, its only caller is the Edge function; mounted unconditionally in
  `backend/src/finance/finance.module.ts:202`. The route scan lists the three routes as
  `UNCONTRACTED_MACHINE_ROUTES` (`backend/src/integrations/provider-callback-route-scan.spec.ts:13-17`).
- NestJS ingress under the contract: no. No `stripe.*` contract in the catalogue, no Stripe adapter for B, no
  effect port in A.
- Still pointing at the Edge webhook: `docs/api/WEBHOOKS.md:21` ("**Endpoint**: `/functions/v1/stripe-webhook`"),
  `docs/api/WEBHOOKS.md:149` (`stripe listen --forward-to localhost:54321/functions/v1/stripe-webhook`),
  `backend/operation-catalogue.json:45932` (generated inventory row), portal tests
  `apps/portal/src/tests/webhooks/stripe-webhook.test.ts:166, 326` and
  `apps/portal/src/tests/setup/setup-fixture-contract.test.ts:49` (test fixtures, no product path).

### M-Pesa / Daraja (legacy entry point `supabase/functions/mpesa-webhook`)

- Subscription collection: `resolveMpesaSubscriptionProviderConfig` accepts `MPESA_CALLBACK_URL` only when the
  path ends in `functions/v1/mpesa-webhook` (`backend/src/finance/subscription-mpesa-provider.helper.ts:41-46`)
  and carries `MPESA_WEBHOOK_SECRET` (lines 47-50); line 27 says the secret floor "mirrors
  MIN_WEBHOOK_SECRET_LENGTH in the mpesa-webhook edge function". The tenant, invoice and payment ids are added
  to the callback URL as query hints (lines 93-103).
- School-fee collection: `FinancialMpesaService` sends `MPESA_CALLBACK_URL` (or `${baseUrl}/callback`) as the
  Daraja `CallBackURL` (`backend/src/financial/financial-mpesa.service.ts:43, 159`); the gateway is dispatch-ready
  for any https `callback_url` (`backend/src/finance/finance-gateway-settings.util.ts:68-74`), which is
  `process.env.MPESA_CALLBACK_URL` (`backend/src/finance/finance-gateway-settings.service.ts:107`).
- How the Edge function authenticates: "Daraja callbacks carry no signature, so none is verified"
  (`docs/api/WEBHOOKS.md:54`); it uses a URL secret plus an STK Push Query re-confirmation
  (`docs/api/WEBHOOKS.md:52-53`).
- NestJS ingress under the contract: no. B refuses a shared-secret scheme by construction
  (`provider-adapter.interface.ts:10-23`), and A's contracts need a provider HMAC over the raw bytes.
- Still pointing at the Edge webhook: the two backend paths above; `backend/.env.example:83`,
  `backend/.env.production.example:140`, root `.env.example:118` and `.env.payment.example:16` (root files are
  outside this job's lanes); `supabase/functions/initiate-mpesa-payment/callback-url.ts:26-28` (a
  `SUPERSEDED_BY_BACKEND` function); `docs/api/WEBHOOKS.md:46`; backend specs
  `subscription-mpesa-provider.helper.spec.ts:23`, `subscription-mpesa-payment.service.spec.ts:44`,
  `finance-gateway-settings.service.spec.ts:29`.

### MTN MoMo (legacy entry point `supabase/functions/mtn-webhook`) and Airtel Money (`supabase/functions/airtel-webhook`)

- Edge path today: MTN re-reads the `X-Reference-Id` through server-held MoMo credentials
  (`supabase/functions/mtn-webhook/index.ts:177-178`); Airtel compares a pre-shared token from
  `Authorization` or `X-Callback-Token` (`supabase/functions/airtel-webhook/index.ts:168-183`). Both settle
  through `POST /internal/mobile-money/settle` (`supabase/functions/_shared/canonical-mobile-money-settlement.ts:6`).
- NestJS side: `MobileMoneySettlementController` (`backend/src/finance/mobile-money-settlement.controller.ts:10-24`,
  `InboundProviderCallbackSeparationGuard` + `ServiceRoleBearerGuard`, `@Public()`), mounted in
  `finance.module.ts:201`.
- Release build: with `RELEASE_BUILD_ALLOWLIST_JSON` set, `ReleaseCatalogueModule` removes the route metadata
  of every handler whose binding is not admitted (`backend/src/release-catalogue/release-catalogue.module.ts:51-63`,
  `adr007-release-exclusion.helper.ts:47-70`). No release catalogue entry names the settle route or the
  `/internal/stripe/*` routes (search of `backend/src/release-catalogue` and `backend/src/common/release*`
  found only an unrelated `fees.mobile_money.xx` test fixture, and
  `release-catalogue-us-39.3.spec.ts:194-210` asserts `POST /api/v1/internal/stripe/apply-financial-effect` is
  `UNLISTED_BINDING`), so both are absent from a release build. Without
  the variable (development builds) both are mounted.
- NestJS ingress under the contract: no. Neither scheme is a raw-byte signature (B would refuse both), and no
  contract exists in A.
- Still pointing at the Edge webhook: provider consoles (outside the repository); the generated rows
  `backend/operation-catalogue.json:45382, 45723`.

### WhatsApp / Meta (legacy entry point `supabase/functions/whatsapp-webhook`)

- Edge path today: `X-Hub-Signature-256` over the raw body, constant time
  (`supabase/functions/whatsapp-webhook/index.ts:107-115`); tenant resolved by `phone_number_id`
  (`tenant-resolution.ts`; the backend claim writer says so at `backend/src/settings/settings-comms.service.ts:109`).
- NestJS ingress under the contract: no. No `meta.*`/`whatsapp.*` contract in A; C has no verifier.
- Still pointing at the Edge webhook: the portal shows a school admin the Edge URL to paste into the Meta
  console: `apps/portal/src/components/integrations/WhatsAppConfigDialog.tsx:119-120` builds
  `${SUPABASE_URL}/functions/v1/whatsapp-webhook`, line 152 renders it as "Configure webhook URL", line 231 tells
  the admin to "configure the webhook URL in Meta Business Manager"; `backend/operation-catalogue.json:46064`.

### SMS delivery receipts

- No Edge webhook receives SMS delivery receipts (none of the 67 functions does; inventory Part 1). The only
  intake is C, refused by default. No legacy entry point.

### `POST /internal/mobile-money/settle`

- Covered under MTN/Airtel above. It is the sixth name in `LEGACY_PROVIDER_CALLBACK_ENTRY_POINTS`
  (`provider-callback-contract.helper.ts:204-211`) and in `INBOUND_PROVIDER_CALLBACK_ENDPOINTS`
  (`backend/src/integrations/inbound-provider-callback-separation.guard.ts:53-57`).

### Registry and route scan

- `EDGE_FUNCTION_REGISTRY` marks all five webhooks `NOT_RETAINED` with no caller
  (`backend/src/common/edge-function-registry.helper.ts:68-92`).
- The route scan enumerates the five Edge webhooks by name and fails on any unknown public provider-like route
  (`provider-callback-route-scan.spec.ts:82-107`).

## 4. What follows from the text

The task's step 2 says: where a NestJS ingress satisfies FR-001..FR-005, repoint; where it does not, build it;
and stop on a provider when a requirement needs a decision no document makes.

For every real provider, no ingress exists that a provider could be pointed at, and building one needs values
the documents leave open:

- Stripe. Closest text: feature 55 line 280 ("Provider contracts for any payment or SMS provider are OPEN and a
  separate profile"), line 541 (provider-specific contract values belong to provider features), line 309 ("each
  provider path is rebuilt under FR-001..FR-005 only when a profile admits it"), and
  `provider-callback-receipt-store.helper.ts:116-118` (no effect port). Open question: which account routing
  key and secret custody a Stripe contract uses (the Edge function trial-verifies per-tenant signing secrets
  read from `payment_gateway_settings`; the primitive resolves keys through a `ProviderCallbackKeyPort` that
  has no implementation, and feature 55 line 349 puts provider signing secrets "in the Vercel secret store, per
  environment and per consumer"), and which settlement the verified event drives (the
  `StripeSettlementService` writers behind `/internal/stripe/*`, or feature 19's intent and settlement path).
- M-Pesa / Daraja. Closest text: `docs/api/WEBHOOKS.md:54` ("Daraja callbacks carry no signature"), FR-002
  ("Signature verification MUST use the raw bytes where the provider contract requires them") and
  `provider-adapter.interface.ts:10-14` ("A static shared-secret token ... is refused"). Open question: is a
  Daraja callback admissible at all under FR-002 when the provider signs nothing, and if so, is the URL secret
  plus an STK Push Query re-confirmation the accepted authentication, with the account derived from the
  server-issued `CheckoutRequestID` rather than from the URL query hints?
- MTN MoMo and Airtel Money. Same question as Daraja: MTN signs nothing (authenticity comes from a re-read
  through server-held credentials) and Airtel sends a pre-shared token, which
  `provider-adapter.interface.ts:13-14` refuses.
- WhatsApp / Meta. Meta signs the raw body, so the scheme fits FR-002, but `BP-COMMS-PROVIDER-CHANNEL-001` is
  disabled (feature 55 line 85) and there is no effect for an inbound message or status in any accepted
  spec. Open question: what a verified Meta callback records or changes, and whether tenant routing by the
  signed `phone_number_id` (one platform app secret for all tenants) satisfies feature 55's "server-held
  mapping keyed by provider account and environment" (line 125).

What needs no new decision, because O-55-6 already decided it, is that nothing may keep pointing a provider or
an admin at an Edge webhook. That part is done in this change set per provider.

## 5. Gap found in the existing primitive

Mutation "tenant taken from the body" survived the whole primitive suite (54 passed). A test that sends a
correctly signed body naming another tenant and asserts that the receipt and audit fact carry the routed
tenant is added in the follow-up commit, and the mutation is re-run against it.

## 6. Two defects fixed after the measurement (2026-11-28)

Merged `origin/dev` at `bfa1012469` first (no conflict). No per-provider ingress is built here: feature 55
line 280 ("Provider contracts for any payment or SMS provider are OPEN and a separate profile") keeps those
contracts parked for the owner.

### 6.1 Communication status callback verified the raw bytes after parsing (commit `b07e436d5a`)

- Text: FR-002 (line 60) "wrong signed bytes ... MUST deny before durable acceptance and MUST NOT reveal which
  check failed"; API Requirements (line 158) "All request and response bodies use DTOs (Feature 53) except the
  raw callback body, which is verified before parsing."
- Was: `@Body() body: CommProviderCallbackBodyDto` on the handler, so the JSON parser and the global validation
  pipe ran first; a malformed or schema-invalid body answered 400 while a well-formed one answered 401.
- Now: `app-setup.ts:179` mounts a raw parser on `/api/v1/internal/communication/provider-callback`; the handler
  binds no body; `comm-provider-callback.service.ts:69` checks the signature over the raw bytes, line 75 parses
  and validates the DTO only afterwards (`comm-provider-callback-body.helper.ts`, the same parse-after-verify
  shape as the feature 72 video webhook's `parseMinimizedEvent`), line 79 applies account provenance to the
  validated DTO. Every refusal is the same 401 `COMM_PROVIDER_CALLBACK_UNVERIFIED`.
- Proof: `comm-provider-callback-raw-bytes.spec.ts`, over HTTP through `configureApp`. Re-binding `@Body()` on the
  handler: 5 failed, 5 total.
- Replay: the sandbox scheme signs only the body, so it has no timestamp or nonce. A byte-identical replay is
  caught by the unique (provider, account, event_ref) key, answered 200 `{outcome: "replayed"}` and never
  applied twice. Whether a replay should be a 401 instead is a contract question for the provider profile.

### 6.2 Subscription M-Pesa collection required the never-deployed Edge webhook (commit `3c0741c158`)

Reachability today, from the code:

- Route `POST /api/v1/finance/subscription-payments/mpesa/initiate`
  (`subscription-payment-initiation.controller.ts:41,75`), mounted unconditionally (`finance.module.ts:203`),
  behind `SupabaseGuard` + `RolesGuard` (line 42; owner/admin/finance/bursar, line 32) and
  `@AdmitLegacyPrompt('mpesa', 'subscription')` (line 76).
- That guard always denies: source `subscription` resolves to `UNRESOLVED_PROMPT_CONTEXT`
  (`legacy-prompt-admission.guard.ts:96`), whose `organizationId` is null, and `decideLegacyPrompt` returns
  `operation_not_admitted` (`legacy-prompt-admission.helper.ts:129`), so the answer is 403
  `PROVIDER.OPERATION.NOT_ADMITTED` with an audit fact. `FR-005.legacy-prompt-admission.spec.ts:227` asserts this.
- Release build: no `RELEASE_CATALOGUE_ENTRIES` row names the route (`release-catalogue.entries.ts` has zero
  `subscription-payments` matches), so with `RELEASE_BUILD_ALLOWLIST_JSON` set `excludeNonAdmittedHandlers`
  (`release-catalogue.module.ts:59`) removes it.
- If the service were reached: with `MPESA_CALLBACK_URL` unset, it answered 503 `PROVIDER_NOT_CONFIGURED` before
  reserving anything. With it set to the Edge URL carrying the secret, it reserved a pending
  `subscription_payments` row and sent an STK push whose callback went to a function O-55-6 says is never
  deployed.

Now: `subscription-mpesa-payment.service.ts:48` asks `MpesaSubscriptionCallbackAdmission` first. The default
`NoAdmittedMpesaSubscriptionCallback` admits nothing, so the existing 503 `PROVIDER_NOT_CONFIGURED` comes before
any Daraja call and before the reservation. The config check no longer names an Edge path. The four example
files leave `MPESA_CALLBACK_URL` empty, with one comment line saying the callback contract is not yet decided.
Amount, currency, ledger and idempotency code are unchanged. Proof: the "no admitted NestJS callback contract"
block of `subscription-mpesa-payment.service.spec.ts` (fetch faked and never called; no transaction, reservation
or update). Restoring the old helper: 16 failed. Removing the gate: 2 failed.

Not changed here: the root `.env.example` lines 109-117 still document the Edge function's
`MPESA_CALLBACK_ALLOWED_CIDRS` allowlist, and school-fee M-Pesa (`financial-mpesa.service.ts`,
`finance-gateway-settings.service.ts`) still sends whatever `MPESA_CALLBACK_URL` holds.
