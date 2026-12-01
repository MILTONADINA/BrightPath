# Edge Functions: remaining security-fixed set, local test receipts (2026-11-30)

Base: dev `62479e1f99` (clone `w-edge-functions-remaining-1130`). Local only: no Docker, no hosted
project, no `supabase functions deploy`, no provider call. Tests run through `scripts/test-edge-functions.sh`
(Deno 2.9.0, `.deno-version` 2.9.0), one test file per invocation, exit code recorded per file.

## Scope note: "nine" is not in the repository

The roadmap item (P6, "9 security-fixed edge functions deployed") is not in this repository. `docs/architecture/MIGRATION_ROADMAP.md`
has no Edge entry, and a search of `docs` for "security-fixed", "9 security", "nine" and "edge functions deployed" finds only
`docs/evidence/edge-functions-local-runtime-20261127.md`, which names **22** security-fixed functions (its Part 3). No list of nine
exists here, so the nine cannot be named. This document covers the 22 documented functions. The orchestrator should confirm
which nine the roadmap means.

## 1. The 22 functions: caller status and fix

Caller status is decided by `backend/src/common/edge-function-registry.helper.ts`. Its only RETAINED entries are
`send-invitation-email`, `send-sms` and `send-whatsapp`. None of the 22 is in it. The non-retained classification uses the
grep below.

Grep (this session): `rg -o` for the 22 names over `apps/portal/src apps/flutter/lib backend/src packages deploy .github
supabase/functions` with test files, markdown, and `*.spec.ts` excluded. Also `rg -n "functions/v1/|functions\.invoke\("` over
`backend/src` and `apps/portal/src`. The only backend `functions.invoke` sites are `backend/src/queues/provisioning-attempt-reconciliation.helper.ts:149`
(`send-invitation-email`), `backend/src/communication/communications-dispatch.helper.ts:156` (`send-sms`), and
`backend/src/finance/finance-reminder-delivery.helper.ts:263` (the `functionName` values at :234 and :240 are `send-sms` and `send-whatsapp`).
Every other hit for the 22 names is a comment, a shared-helper constant, a `scripts/` registry, or a `_test` file. Supabase migrations
contain no `cron.schedule` or `net.http_post` (`rg -n "cron.schedule|net.http_post" supabase/migrations` = 0 lines), so no
scheduled caller exists.

Fix column: the repository has no per-function record of a security fix. The commit listed is the most recent `fix` commit touching
the directory (`git log -3 -- supabase/functions/<fn>`); it is an identification aid, not a verified fix commit.

| # | Function | Caller status | Most recent `fix` commit touching dir | Fix, per source |
|---|---|---|---|---|
| 1 | generate-receipt-pdf | RETIRED (no caller) | e07ec6d2b9 | Part 1 inventory: SUPERSEDED_BY_BACKEND; not stated in the repo |
| 2 | generate-report-card | RETIRED (no caller) | e07ec6d2b9 | `report-card-authz.ts` second route implementation (notes at :128) |
| 3 | generate-student-report | RETIRED (no caller) | e07ec6d2b9 | not stated in the repo |
| 4 | get-attendance-report | RETIRED (no caller) | e07ec6d2b9 | tenant from profile, never body (`index.ts:41-43`) |
| 5 | get-class-performance | RETIRED (no caller) | 252feb28ef | pending `assessments.deleted_at` guard (2cb4d33923, subject) |
| 6 | generate-subscription-invoice | RETIRED (no caller) | 1c4f60b8be | INV-AUTHZ-002 role gate |
| 7 | generate-subscription-invoice-pdf | RETIRED (no caller) | e07ec6d2b9 | not stated in the repo |
| 8 | connect-bank-account-oauth | RETIRED (no caller) | 1c4f60b8be | INV-AUTHZ-002 role gate |
| 9 | sync-bank-account | RETIRED (no caller) | 1c4f60b8be | INV-AUTHZ-002 role gate; tenant-id-from-body IDOR comment (`index.ts:23`) |
| 10 | send-invitation-sms | RETIRED (no caller) | e07ec6d2b9 | service-caller only; tenant from request (`index.ts:71`) |
| 11 | send-invitation-whatsapp | RETIRED (no caller) | e07ec6d2b9 | cross-tenant IDOR fix; body tenant ignored for user callers (`index.ts:60-64`) |
| 12 | send-payment-reminder | RETIRED (no caller) | e07ec6d2b9 | tenant mismatch check (`index.ts:201`) |
| 13 | handle-principal-transfer | RETIRED (no caller) | 72d998bf13 | "retire unsafe principal transfer" (retired_test.ts) |
| 14 | bulk-import-execute | RETIRED (no caller) | 1868c5d56a | not stated in the repo |
| 15 | bulk-create-users | RETIRED (no caller) | 1868c5d56a | not stated in the repo |
| 16 | create-bulk-invitations | RETIRED (no caller) | 3bb4afbb2d | "retire the legacy bulk invitation producer" |
| 17 | ai-generate-homework | RETIRED (no caller) | 8212dbff40 | "retire legacy AI bypasses"; 410 at `index.ts:18` |
| 18 | get-network-usage | RETIRED (no caller) | 1868c5d56a | not stated in the repo |
| 19 | stripe-webhook | UNKNOWN (provider callback, not a backend caller) | 1f5f5ec989 | "bind payment_intent writes to the verified tenant (SEC-F1, SEC-F20)". Registry marks it NOT_RETAINED; Part 1 keeps it. Owner decision |
| 20 | initiate-mpesa-payment | RETIRED (no caller) | 62ad8f1e70 | M-Pesa callback source-IP allowlist. Name hits in backend are a DTO filename (`financial/initiate-mpesa-payment.dto`) only |
| 21 | initiate-airtel-payment | RETIRED (no caller) | e07ec6d2b9 | not stated in the repo |
| 22 | onboarding-group | RETIRED (no caller) | eb4e47d10c | "edge principal re-issue compare-and-sets (INV-CONC-039)" |

Only `stripe-webhook` is UNKNOWN. The grep cannot see provider consoles, where its URL is configured
(`docs/api/WEBHOOKS.md:21`). It is not a RETAINED function under the registry.

## 2. Local test runs (this session)

Command, per file: `bash scripts/test-edge-functions.sh supabase/functions/<fn>/<test>.ts` (99 files, exit code recorded).

Totals (this session): 99 files, rc=0 for all 99, 716 passed, 0 failed. Per-function aggregate:

| Function | Files | Passed | Failed |
|---|---|---|---|
| ai-generate-homework | 1 | 7 | 0 |
| bulk-create-users | 4 | 21 | 0 |
| bulk-import-execute | 10 | 70 | 0 |
| connect-bank-account-oauth | 2 | 7 | 0 |
| create-bulk-invitations | 2 | 2 | 0 |
| generate-receipt-pdf | 3 | 17 | 0 |
| generate-report-card | 7 | 48 | 0 |
| generate-student-report | 5 | 31 | 0 |
| generate-subscription-invoice | 6 | 46 | 0 |
| generate-subscription-invoice-pdf | 5 | 41 | 0 |
| get-attendance-report | 3 | 34 | 0 |
| get-class-performance | 4 | 20 | 0 |
| get-network-usage | 1 | 4 | 0 |
| handle-principal-transfer | 2 | 13 | 0 |
| initiate-airtel-payment | 3 | 12 | 0 |
| initiate-mpesa-payment | 7 | 56 | 0 |
| onboarding-group | 8 | 44 | 0 |
| send-invitation-sms | 1 | 70 | 0 |
| send-invitation-whatsapp | 1 | 6 | 0 |
| send-payment-reminder | 8 | 62 | 0 |
| stripe-webhook | 15 | 101 | 0 |
| sync-bank-account | 1 | 4 | 0 |

These match the 2026-11-27 receipts (716 passed, 99 files). The per-file raw logs are in the scratch directory
`/Users/milto/.hermes/cache/scratch/edgerem.Z6Y1Hr/` (pruned after 24 h idle; the summary is copied in section 6).

Functions with no test of their fix:

- `ai-generate-homework`: its only test (`question-count_test.ts`) covers the question-count bound, not the retirement. The 410
  retirement (`index.ts:18`, `retiredEdgeResponse`) has no test in its directory. `_shared/retired-edge_test.ts` tests the helper,
  not this function. The live 410 was recorded on 2026-11-27 (local-runtime evidence, row 17).
- Every other function has a test file whose name matches its fix (for example `retired_test.ts`, `authz_test.ts`,
  `role-gate_test.ts`, `cross-tenant-intent-binding_test.ts`). Whether those tests cover the specific fix was not checked line by line.

## 3. "Not shown" lines from docs/evidence/edge-functions-local-runtime-20261127.md

Section "What this does not show" (line 251), with the local act that would show each:

- "Not Supabase's hosted platform: no hosted auth configuration, secrets store, quotas, regions or cold starts." Only a hosted deploy shows this.
- "No provider call was made: no Stripe, Daraja, Airtel, MTN, Meta or SMS API, and no real provider callback was replayed. The provider-side callback destinations were not checked." Only a provider sandbox (owner-approved, non-production credentials) shows this. A local stub cannot.
- "Role and cross-tenant behaviour of the 21 skipped functions was not tested live (only their unit tests and the no-token refusal)." Local act: run the role and cross-tenant requests on stack B for each function the owner keeps. Not needed for functions that stay not deployed.
- "`stripe-webhook` cross-tenant refusal was not tested live (unit tests only)." Local act: seed a tenant with a signing secret and a payment row on stack B (synthetic data), then post a correctly signed event for the other tenant. Changes stack B's data.
- "The public origin does not route `/functions/v1` on stack B, so no browser-path request was made." Local act: a Caddy route change on stack B (its Caddyfile is outside the repo). Needs the CTO's approval.
- "The hosted deploy itself is still to do at launch, after finding 1 is resolved and the owner decides the retention list." Hosted only.

Section "What this does not show" (line 478, retained proof):

- "No real provider was called. Provider acceptance, rejection, throttling and delivery receipts are stubbed." Provider sandbox only.
- "The hosted Supabase gateway and platform JWT check were not used (the runtime's `VERIFY_JWT=false`)." Hosted only.
- "The `communications-dispatch` call site was not invoked live." Local act: create a real communication row on stack B and drive the paid-channel permit path (`consumePaidCommunicationDispatchPermit`).
- "No tenant-scoped service credential exists, so 'credential for A, body names B' can only be shown as the tenant-less service key acting for B (finding 7). Fixing that is an owner decision." Not a local act. It is a design decision.

Other "not shown" items in the Part 3 table and findings:

- `stripe-webhook` row: "not run live (no payment or tenant signing-secret rows on stack B)". Same act as the cross-tenant line above.
- Finding 1: hosted containment answers 503 until the ADR-007 envelope exists. Hosted or ADR work only.
- Finding 3: "`BACKEND_URL` is unset, so settlement fails closed with 503". A local act is a reviewed runtime-to-backend route on stack B, then a settlement run. That is a compose change and needs the CTO's approval.

## 4. Body-supplied tenant or user ids, and unchecked writes

Scanner, this session: `node scripts/scan-edge-unchecked-writes.mjs` printed `INV-CONC-003: 281 files, 116 write sites — checked=93 port=17 builder=4 returned=2 UNCHECKED=0` and `OK: 0 unchecked (baseline 0)`.

Functions that take a tenant id from the request body, with file:line (grep this session):

- `supabase/functions/send-sms/index.ts:61` `const tenant_id = body.tenant_id;` (RETAINED; comments at :59-60 mention the IDOR)
- `supabase/functions/send-whatsapp/index.ts:116` `const tenantId = body.tenant_id ?? "";` (RETAINED)
- `supabase/functions/send-invitation-email/index.ts:74` destructures `tenant_id` from the body (RETAINED; `:44` declares it)
- `supabase/functions/send-invitation-whatsapp/index.ts:60` destructures `tenant_id: bodyTenantId` from the body. Used at :100 and :146 with `.eq("tenant_id", resolvedTenantId)`.
- `supabase/functions/send-invitation-sms/index.ts:71` destructures `tenant_id` from the body. Used at :185 with `.eq("tenant_id", tenantId)`.

Writes in those functions, with their error handling:

- `send-invitation-whatsapp/index.ts:142-148`: `user_invitations.update` checks `updateError || !updatedInvite` and throws. Scoped by `id` and `tenant_id`.
- `send-invitation-sms/index.ts:181-190`: same pattern.
- `send-sms` and `send-whatsapp` write only through `sms_logs`, `communication_logs`, `usage_counters` and `delivery-idempotency` sites. The evidence (local-runtime, section 3) lists each with its error check. The scanner reports 0 unchecked.

Not a finding: an unchecked money, auth or entitlement write was not found in the 22 functions or the three RETAINED functions. Write sites in `stripe-webhook`, `initiate-mpesa-payment`, `initiate-airtel-payment`, `generate-subscription-invoice`, `send-payment-reminder`, `onboarding-group`, `bulk-import-execute` and `bulk-create-users` were counted by the scanner (`UNCHECKED=0`). No row was read one by one here beyond those listed above.

Observation (not a write): `increment_usage_counter` increments `count_value` only (local-runtime evidence, observation 8). Fixing it needs a new migration, which this task does not allow.

## 5. Final table

| Function | Retained? | Tests pass? (this session) | Local proof still owed | Hosted-only step |
|---|---|---|---|---|
| generate-receipt-pdf | RETIRED (no caller) | yes, 3 files, 17 passed | none for retirement; live role/cross-tenant only if owner keeps it | deploy only if retention decided |
| generate-report-card | RETIRED | yes, 7 files, 48 passed | same | same |
| generate-student-report | RETIRED | yes, 5 files, 31 passed | same | same |
| get-attendance-report | RETIRED | yes, 3 files, 34 passed | same | same |
| get-class-performance | RETIRED | yes, 4 files, 20 passed | same | same |
| generate-subscription-invoice | RETIRED | yes, 6 files, 46 passed | same | same |
| generate-subscription-invoice-pdf | RETIRED | yes, 5 files, 41 passed | same | same |
| connect-bank-account-oauth | RETIRED | yes, 2 files, 7 passed | same | same |
| sync-bank-account | RETIRED | yes, 1 file, 4 passed | same | same |
| send-invitation-sms | RETIRED | yes, 1 file, 70 passed | live role/cross-tenant (not run) | same |
| send-invitation-whatsapp | RETIRED | yes, 1 file, 6 passed | live role/cross-tenant (not run); body tenant_id at :60 | same |
| send-payment-reminder | RETIRED | yes, 8 files, 62 passed | live role/cross-tenant (not run) | same |
| handle-principal-transfer | RETIRED | yes, 2 files, 13 passed | none (410 only) | same |
| bulk-import-execute | RETIRED | yes, 10 files, 70 passed | live role/cross-tenant (not run) | same |
| bulk-create-users | RETIRED | yes, 4 files, 21 passed | live role/cross-tenant (not run) | same |
| create-bulk-invitations | RETIRED | yes, 2 files, 2 passed | none (410 only) | same |
| ai-generate-homework | RETIRED | yes, 1 file, 7 passed; no test of the 410 retirement | add a retirement test, or accept the live 410 from 2026-11-27 | same |
| get-network-usage | RETIRED | yes, 1 file, 4 passed | live role/cross-tenant (not run) | same |
| stripe-webhook | UNKNOWN (owner decision: registry NOT_RETAINED, Part 1 keeps it) | yes, 15 files, 101 passed | cross-tenant live (synthetic tenant with signing secret); settlement route to backend (finding 3) | provider console URL; JWT opt-out flag; hosted containment (503) |
| initiate-mpesa-payment | RETIRED | yes, 7 files, 56 passed | live role checks (not run) | same |
| initiate-airtel-payment | RETIRED | yes, 3 files, 12 passed | live role checks (not run) | same |
| onboarding-group | RETIRED | yes, 8 files, 44 passed; 400 not 401 without token (finding 4) | none for retirement | same |

Caller status is from the grep in section 1 only. The no-token responses for these functions were recorded on 2026-11-27 and were not re-run here.

## 6. Receipts

Summary lines copied from this session's output:

- `rc=0 supabase/functions/ai-generate-homework/question-count_test.ts | ok | 7 passed | 0 failed (335ms)`
- `rc=0 supabase/functions/stripe-webhook/tenant-signing-secret_test.ts | ok | 22 passed | 0 failed (438ms)`
- `rc=0 supabase/functions/send-invitation-sms/handler_test.ts | ok | 70 passed | 0 failed (89ms)`
- `files 99 passed 716 failed 0`
- `INV-CONC-003: 281 files, 116 write sites — checked=93 port=17 builder=4 returned=2 UNCHECKED=0`
- `OK: 0 unchecked (baseline 0)`
