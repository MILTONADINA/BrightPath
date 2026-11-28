# Provider callback contradictions: independent verification (2026-11-28)

Under review: the branch's own commits `4d673fc6ed..f08a8b488b` (`git log --oneline --no-merges origin/dev..HEAD`)
and section 6 of `docs/evidence/provider-callback-ingress-20261128.md`. No provider is activated by this work or
by this verification.

Verdict: **ACCEPT_WITH_CHANGES.** Both builder claims hold in their central part (signature over raw bytes before
any parse; subscription M-Pesa refused with the existing 503 before Daraja or a row). Three defects were found and
fixed here; several gaps below are left open because their answer belongs to the OPEN provider contract.

## What the builder did not finish (status "partial")

1. **A touched-module test was left failing.** `src/communication/outbox/fr-023-gate-recheck.spec.ts` failed alone
   (`Tests: 1 failed, 1 total`, `UnauthorizedException: COMM_PROVIDER_CALLBACK_UNVERIFIED`). Cause: the service now
   DTO-validates the verified body, and the outbox test double minted `effect_id` as `effect-001`, which fails
   `client_reference`'s `@IsUUID()`. The column is `@db.Uuid` with `gen_random_uuid()` (`prisma/schema.prisma`), so
   the double was wrong, not the service. Fixed: the double now mints UUID-shaped effect ids.
2. Section 6 already lists: root `.env.example` still documents the Edge `MPESA_CALLBACK_ALLOWED_CIDRS` allowlist;
   school-fee M-Pesa still sends whatever `MPESA_CALLBACK_URL` holds. Confirmed, not changed (see section 6 below).
3. The builder's commits changed root `.env.example` and `.env.payment.example` (outside `backend/**`, `docs/**`).
   Noted for the integrator; not touched here.

## 1. Raw bytes

- HMAC-SHA256 over `input.rawBody` with `timingSafeEqual` after a length check and a strict `^[0-9a-f]{64}$`
  header format (`comm-provider-status-verifier.ts`). The secret is held by the verifier object (server side),
  never read from the request. `SandboxHmacStatusVerifier` throws for a secret shorter than 32 bytes, so an empty
  secret cannot construct a verifier; the default registry (`NoConfiguredProviderStatusVerifiers`) holds none, so
  every callback is refused.
- One secret per (provider, account): `ListedProviderStatusVerifiers.forProvider` returns the first verifier for a
  provider, so a second account of the same provider cannot be registered today. A per-tenant/account secret store
  does not exist; that is the provider contract (feature 55 FR-001, OPEN).
- Parser scope: route-scoped `express.raw` mounted before `createBodyCapMiddleware` and `express.json`
  (`app-setup.ts`); proven by behaviour: malformed JSON to a sibling path still gets 400 from the JSON parser.
- **Defect fixed (bytes on the wire):** the route's `express.raw` inflated `Content-Encoding: gzip`, so the HMAC was
  computed over the decompressed bytes, not the bytes received: a gzip body signed over its decoded form verified
  and reached the database (500 from the recording double). Now `inflate: false`.
- **Defect fixed (decode before verify):** with `inflate: false` the parser rejects an encoded body without reading
  it, and the later global `express.json` then inflated and parsed it as JSON. The refused body is now read off and
  discarded so no later parser decodes it.

## 2. Uniform refusal

Over HTTP through `configureApp`, with a recording database double (every property read is recorded):
missing signature, wrong signature, a signature by another account's key, a signed schema-invalid body
(`status: "<script>…"`), a signed body naming another account, an unknown provider, wrong content type, an oversized
signed body, an unsupported content encoding and a gzip body: one status and one body, and zero database accesses.
The refusal body is the fixed `COMM_PROVIDER_CALLBACK_UNVERIFIED`; no attacker content is echoed.

- **Defect fixed (oracle):** oversized answered `413 request entity too large` and an unknown encoding
  `415 unsupported content encoding "x-unknown"` while a wrong signature answered 401 — the parser revealed which
  check failed (feature 55 FR-002 "MUST NOT reveal which check failed"). The parser failure now continues with no
  bytes and the service gives the same 401. Builder claim (1) "every refusal is the same 401" was false for these two
  variants before this fix.
- Not identical: a replayed delivery is answered `200 {outcome: "replayed"}`, not the refusal (section 3).
- The response code differs from feature 55 line 158 (`PROVIDER.CALLBACK.REJECTED` for every verification
  failure); the route uses `COMM_PROVIDER_CALLBACK_UNVERIFIED` (feature 09 vocabulary). Left for feature 53/55.

## 3. Replay and idempotency

- Same id, same bytes: not applied twice (unique (provider, account, event_ref); one event row, generation unchanged).
- Same id, different body: **not refused**, answered `200 {outcome: "replayed"}`; proven never applied (status and
  delivery state unchanged, the stored event keeps the first status). Feature 55 FR-001 puts
  "late/duplicate/conflicting callbacks" in the per-provider contract (OPEN); left open.
- Timestamp tolerance: none exists in code. Feature 55 FR-002 requires it: "an invalid replay (timestamp outside the
  window, reused nonce) MUST deny before durable acceptance". The sandbox scheme signs only the body; the window value
  is per contract (`provider_operation_contracts.replay_window_seconds`, not built). Open.
- Feature 55 line 158 keys idempotency on "(provider operation, provider account reference, environment, provider
  event id)"; the code has no environment component. Open (contract).

## 4. Tenant binding

The callback carries no principal. The row is found by provider + `provider_account_ref` (the verifier's account)
+ provider reference or echoed effect id; tenant and school are then taken from that row and every write predicates
both (`comm-provider-status-apply.helper.ts`). Proven by behaviour with two tenants holding the same provider
reference under different accounts: account A's valid callback changes only tenant A's message; account A naming
tenant B's effect id is `recorded` and changes nothing; a signed body naming account B is refused 401.

## 5. DTO rule

`node scripts/check-endpoint-dto-binding.mjs`: `OK: 0 unvalidated binding(s) (baseline 0)`. The FR-005 endpoint
conformance suite (`src/common/security-content/fr-005-endpoint-conformance.spec.ts`) and the response-schema
invariant (`src/common/validation/controller-response-schema-invariant.spec.ts`) pass. The branch adds no baseline,
registry, exemption, allowlist or semgrep line (no such file in `git diff --name-only origin/dev..HEAD`).
`check-openapi-freshness.mjs`: PASS; the contract did not change (the controller is `@ApiExcludeController`).

## 6. M-Pesa initiation and other provider initiation paths (INV-VERIFY-013: listed, not fixed)

Subscription M-Pesa: with no admission bound (`MPESA_SUBSCRIPTION_CALLBACK_ADMISSION` has no provider), the
existing 503 `PROVIDER_NOT_CONFIGURED` comes before Daraja, the transaction, the reservation and any update
(builder's spec; mutation re-run below).

Other initiation paths. "Provider admission" = `admitCollect`/`admitSms`/channel admission/legacy prompt guard;
"callback admission" = a check that an admitted NestJS callback contract receives the outcome (only subscription
M-Pesa has one):

| Path | Provider admission first | Callback admission first |
|---|---|---|
| School-fee M-Pesa `POST /financial/mpesa/stk-push` (`financial-mpesa.service.ts`) | No: only `@RequireMobileMoney` (paid add-on) and the tenant gateway row | No. Falls back to `${baseUrl}/callback`, i.e. `https://api.safaricom.co.ke/callback`, when `MPESA_CALLBACK_URL` is unset |
| Gateway M-Pesa `finance-gateway-payments` (`mpesa-stk-push.helper.ts`) | Yes: `@MobileMoneyPrompt('mpesa')` + `admitCollect` | No: sends the tenant row's `callback_url` |
| MTN / Airtel MoMo (`finance-momo.service.ts`, `payments-gateway.controller.ts`) | Yes: `@MobileMoneyPrompt` + `admitCollect` | No |
| Gateway Stripe (`finance-gateway-stripe.service.ts`) | Yes: `admitCollect` | No (webhook contract not checked) |
| Subscription Stripe (`subscription-stripe-payment.service.ts`) | No: only `resolvePlatformStripeConfiguration` | No |
| Stripe refund (`payments-gateway.service.ts`) | Yes: refund decision gate | No |
| SMS (`sms-sender.service.ts`) | Yes: `admitSms` + `refuseUnadmittedSmsChannel` | No (status callback refuses all: no verifier) |
| SMS connection test (`integrations-messaging-test.service.ts`) | Yes: `admitSmsConnectionTest` | n/a |
| WhatsApp (`settings-comms-whatsapp-claim.helper.ts`, messaging test) | Not verified here | No |
| Email (Resend, `email-resend-transport.helper.ts`) | Runtime admission `assertResendTransportAdmitted` only | n/a |
| Push (FCM, `notification-push.service.ts`) | No: initialised whenever credentials exist | n/a |

## 7. Throttling

No `@Throttle`/guard on `CommProviderCallbackController`; only the global `AppThrottlerGuard`, which for an
unauthenticated request meters per client IP. No per-account or per-operation budget (feature 55 line 158:
"layered budgets per origin, provider account and operation"). Open; the account is known only after verification.

## Changes in this verification

- `backend/src/communication/provider-callback/comm-provider-callback-raw-parser.helper.ts` (new): the route's raw
  parser with `inflate: false`; a parser failure reads off and discards the body and continues with no bytes.
- `backend/src/app-setup.ts`: mounts it on the callback path.
- `backend/src/communication/outbox/comm-outbox-fake.spec-helper.ts`: UUID-shaped `effect_id`, as the column is.
- `backend/src/communication/provider-callback/comm-provider-callback-uniform-refusal.spec.ts` (new): the
  behavioural proofs above.

## Mutation proofs

| Mutation | Result |
|---|---|
| Builder 1: re-bind `@Body() CommProviderCallbackBodyDto` on the handler, `comm-provider-callback-raw-bytes.spec.ts` | `Tests: 5 failed, 5 total` |
| Builder 2: drop the callback-admission gate, `subscription-mpesa-payment.service.spec.ts` | `Tests: 2 failed, 16 passed, 18 total` |
| Own 1: restore the old `express.raw({ type: () => true, limit: '64kb' })` mount, uniform-refusal spec | `Tests: 2 failed, 5 passed, 7 total` (413 instead of 401; gzip reaches the database) |
| Own 2: on parser failure call `next()` without reading off the body, uniform-refusal spec | `Tests: 1 failed, 6 passed, 7 total` (the global JSON parser decoded and parsed the refused gzip body) |

All restored; final run of the touched modules: `Test Suites: 264 passed, 264 total`.

## Commands run

`npx tsc --noEmit -p tsconfig.build.json` (exit 0); `npx jest --maxWorkers=3` on `src/communication`,
`src/finance/subscription-`, `src/finance-collection/provider`, `src/app-setup`, `src/common/security-content`,
`src/common/validation`; `npx eslint --max-warnings=0` on the 21 changed TypeScript files (exit 0);
`node scripts/check-endpoint-dto-binding.mjs`, `node scripts/check-tenancy-invariants.mjs`,
`node scripts/check-openapi-freshness.mjs`; `gitleaks git --redact --log-opts "origin/dev..HEAD"`.
`npx tsc --noEmit -p tsconfig.json` (with specs) aborted with `Abort trap: 6` on this host and gave no result.
