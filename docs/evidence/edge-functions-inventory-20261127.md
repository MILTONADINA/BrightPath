# Edge Function inventory: who still calls each function (2026-11-27)

Base commit: `ece696d166` (dev tip, clone `w-edge-functions-local-runtime-1127d`). One row for every directory under
`supabase/functions/` except `_shared/` (67 functions). Nothing was deleted; this list is the deliverable.

## How the callers were searched

For every function name, a fixed-string search (`rg -l --fixed-strings <name>`) ran over `apps/portal/src`,
`apps/flutter/lib`, `apps/marketing`, `backend/src`, `packages/`, `supabase/migrations`, `deploy/`, `scripts/`,
`.github/` and `docs/`. A second search looked for the call shapes themselves in non-test client and backend
source: `functions.invoke`, `functions/v1`, `invokeEdge`, `FUNCTIONS_URL`. Results:

- `apps/flutter/lib` and `apps/marketing`: no Edge Function call of any kind.
- `apps/portal/src` (non-test): one hit, `components/integrations/WhatsAppConfigDialog.tsx:120`, which builds the
  `/functions/v1/whatsapp-webhook` URL for a school admin to paste into the Meta console (a provider
  configuration, not a portal call). The portal test setup stubs `/functions/v1/` (`tests/setup/setup-tests.ts:707`);
  other name hits are comments or page routes (for example the `/accept-invitation` page path).
- `backend/src` (non-test): exactly three `functions.invoke` sites, all server-side and all listed in
  `backend/src/common/edge-function-registry.helper.ts` as `RETAINED`:
  `send-invitation-email` (`queues/provisioning-attempt-reconciliation.helper.ts:149`), `send-sms`
  (`communication/communications-dispatch.helper.ts:156`, `finance/finance-reminder-delivery.helper.ts`) and
  `send-whatsapp` (`finance/finance-reminder-delivery.helper.ts`).
- Backend provider configuration: `finance/subscription-mpesa-provider.helper.ts:43-45` accepts an
  `MPESA_CALLBACK_URL` only when its path ends in `functions/v1/mpesa-webhook`, so subscription M-Pesa collection
  depends on the Edge `mpesa-webhook`. `stripe-webhook` settles through the backend's
  `/internal/stripe/{reserve-subscription,reconcile-subscription,apply-financial-effect}` routes
  (`_shared/canonical-stripe-settlement.ts:55-57`), and the mobile-money webhooks through
  `/internal/mobile-money/settle` (`_shared/canonical-mobile-money-settlement.ts:6`). `docs/api/WEBHOOKS.md:21`
  names `/functions/v1/stripe-webhook` as the Stripe endpoint. The provider-side callback destinations themselves
  live in provider consoles, outside the repository.
- Schedules: there is no `cron.schedule` or `net.http_post` in `supabase/migrations`, no Edge path in
  `backend/vercel.json` crons, and no workflow calls a function. No function is scheduled today.
- Retired functions: 15 entrypoints answer `410` through `retiredEdgeResponse(req, "<backend route>")` (or an
  equivalent inline 410) and name their NestJS replacement in the source.

Every NestJS route below is written without the global `/api/v1` prefix. "Closest route" means it was matched by
purpose from the controller decorators; feature parity was not tested here unless the row says so.

## Classes

`PROVIDER_WEBHOOK` (called by a payment or messaging provider), `SCHEDULED`, `STILL_CALLED_BY_A_CLIENT` (rule 3
violation), `SUPERSEDED_BY_BACKEND` (no caller; a backend route exists), `DEAD` (no caller, no replacement needed).

Three functions fit none of these: NestJS itself invokes them server-side, which rule 3 allows. They are marked
`BACKEND_INVOKED` and kept out of the five classes rather than forced into one (see the open question at the end).

Result: no function is `STILL_CALLED_BY_A_CLIENT`. No function is `SCHEDULED` today. 5 are `PROVIDER_WEBHOOK`,
3 are `BACKEND_INVOKED`, 54 are `SUPERSEDED_BY_BACKEND` and 5 are `DEAD` (67 rows, checked against
`ls supabase/functions`).

Every function, kept or not, is still wrapped by `_shared/release-contained-serve.ts`. On hosted Supabase it
answers `503 EDGE_RELEASE_AUTHORITY_UNAVAILABLE` before any handler code runs, because `SUPABASE_URL` is not
literal loopback there. A kept function therefore needs the ADR-007 release envelope before a hosted deploy can
serve anything (see `docs/deployment/EDGE_FUNCTION_DEPLOYMENT.md`).

## Table

| # | Function | Who calls it today | NestJS route doing the same job | Class | Deploy at launch? |
|---|---|---|---|---|---|
| 1 | accept-invitation | none (retired: 410) | `POST /onboarding/invitation/accept` | SUPERSEDED_BY_BACKEND | No |
| 2 | ai-generate-homework | none (retired: 410) | `POST /ai/generate-homework` | SUPERSEDED_BY_BACKEND | No |
| 3 | ai-suggest-message | none (retired: 410) | `POST /ai/suggest-message` | SUPERSEDED_BY_BACKEND | No |
| 4 | ai-translate | none (retired: 410) | `POST /ai/translate` | SUPERSEDED_BY_BACKEND | No |
| 5 | airtel-webhook | Airtel Money payment callbacks (provider console); settles via `/internal/mobile-money/settle` | none public; `POST /payments/providers/:operationId/callbacks` is the newer provider-callback route, not proven equivalent | PROVIDER_WEBHOOK | Only if Airtel collection is in the launch profile |
| 6 | bulk-create-users | none | `POST /import/bulk/jobs`, `POST /students/bulk-import` | SUPERSEDED_BY_BACKEND | No |
| 7 | bulk-import-execute | none (portal hits are comments and test fixtures) | `POST /import/bulk/jobs` | SUPERSEDED_BY_BACKEND | No |
| 8 | bulk-import-validate | none | `POST /import/bulk/validate` | SUPERSEDED_BY_BACKEND | No |
| 9 | cleanup-test-users | none | `DELETE /admin/test-data/cleanup` | SUPERSEDED_BY_BACKEND | No |
| 10 | compute-usage-snapshot | none | none: the backend reads `tenant_usage_snapshots` (`GET /owner/usage/history`) but has no writer | DEAD | No (open question: who writes usage snapshots) |
| 11 | connect-bank-account-oauth | none; answers `bankIntegrationUnavailable` | `POST /finance/bank-accounts`, `POST /integrations/oauth/:provider/start` | SUPERSEDED_BY_BACKEND | No |
| 12 | create-bulk-invitations | none (retired: 410) | `POST /onboarding/invitations` | SUPERSEDED_BY_BACKEND | No |
| 13 | create-invitation | none (retired: 410) | `POST /onboarding/invitations` | SUPERSEDED_BY_BACKEND | No |
| 14 | create-stripe-payment-intent | none | `POST /finance/stripe/create-intent`, `POST /finance/subscription-payments/stripe/intent` | SUPERSEDED_BY_BACKEND | No |
| 15 | download-submissions | none | none (no ZIP export route for submissions) | DEAD | No |
| 16 | gdpr-delete-data | none (retired: 410; `GDPRTools.tsx:79` says it must not be used) | `POST /gdpr/me/data-erasure`, `POST /gdpr/data-erasure` | SUPERSEDED_BY_BACKEND | No |
| 17 | gdpr-export-data | none (retired: 410) | `POST /gdpr/me/data-export`, `POST /gdpr/data-export` | SUPERSEDED_BY_BACKEND | No |
| 18 | generate-pdf-report | none | `POST /reports/report-card`, `POST /exams/reports/pdf`, `GET /analytics/reports/*` | SUPERSEDED_BY_BACKEND | No |
| 19 | generate-receipt-pdf | none | `POST /finance/receipts/pdf`, `GET /finance/students/:studentId/payments/:paymentId/receipt-pdf` | SUPERSEDED_BY_BACKEND | No |
| 20 | generate-report-card | none (the backend `generate-report-card` is a queue job name in `queues/processors/report.processor.ts`, not an Edge call) | `POST /reports/report-card`, `GET /report-cards/student/:studentId` | SUPERSEDED_BY_BACKEND | No |
| 21 | generate-student-report | none | `GET /grades/report-card/:studentId`, `GET /grades/student/:studentId/card` | SUPERSEDED_BY_BACKEND | No |
| 22 | generate-subscription-invoice | none (its header names `edgeFunctionService.ts` as the caller; that file no longer exists) | `POST /owner/billing/generate-invoice`, `POST /organization/plan/upgrade` | SUPERSEDED_BY_BACKEND | No |
| 23 | generate-subscription-invoice-pdf | none | `GET /finance/subscription-invoices/:id/pdf`, `GET /finance/platform/subscription-invoices/:id/pdf` | SUPERSEDED_BY_BACKEND | No |
| 24 | get-attendance-report | none | `GET /analytics/reports/attendance` | SUPERSEDED_BY_BACKEND | No |
| 25 | get-class-performance | none (`classReportExport.ts:20` is a comment) | `GET /analytics/reports/class-performance` | SUPERSEDED_BY_BACKEND | No |
| 26 | get-integration-credentials | none | `GET /settings/integrations/{sms,whatsapp,email}`, `GET /integrations/provider/:provider` | SUPERSEDED_BY_BACKEND | No |
| 27 | get-network-usage | none | `GET /owner/network/metrics`, `GET /analytics/network/analytics` | SUPERSEDED_BY_BACKEND | No |
| 28 | get-platform-stripe-settings | none | `GET /platform/stripe-settings` | SUPERSEDED_BY_BACKEND | No |
| 29 | handle-principal-transfer | none (retired: 410) | `POST /platform/transfer-requests/:id/review` | SUPERSEDED_BY_BACKEND | No |
| 30 | health | none (all `health` hits are backend/portal health routes, none is `functions/v1/health`) | `GET /health` | SUPERSEDED_BY_BACKEND | No |
| 31 | initiate-airtel-payment | none | `POST /finance/payments/airtel/initiate`, `POST /payments/airtel/initiate` | SUPERSEDED_BY_BACKEND | No |
| 32 | initiate-card-payment | none; fail-closed stub | none needed (no card path in scope) | DEAD | No |
| 33 | initiate-mpesa-payment | none | `POST /finance/mpesa/initiate`, `POST /financial/mpesa/stk-push`, `POST /finance/subscription-payments/mpesa/initiate` | SUPERSEDED_BY_BACKEND | No |
| 34 | initiate-mtn-payment | none | `POST /finance/payments/mtn/initiate` | SUPERSEDED_BY_BACKEND | No |
| 35 | mpesa-webhook | Safaricom Daraja STK callbacks; the backend subscription M-Pesa path requires `MPESA_CALLBACK_URL` to end in `functions/v1/mpesa-webhook` | none public (the backend accepts only this Edge URL as the callback) | PROVIDER_WEBHOOK | Yes, if M-Pesa collection is in the launch profile |
| 36 | mtn-webhook | MTN MoMo callbacks (provider console); settles via `/internal/mobile-money/settle` | none public; see row 5 | PROVIDER_WEBHOOK | Only if MTN collection is in the launch profile |
| 37 | onboarding-group | none | `POST /organization/initialize`, `POST /organization/institutions` | SUPERSEDED_BY_BACKEND | No |
| 38 | onboarding-standalone | none (it only proxies to `POST /organization/initialize`) | `POST /organization/initialize` | SUPERSEDED_BY_BACKEND | No |
| 39 | process-bank-transfer | none; fail-closed stub | `POST /finance/bank-transfer` | SUPERSEDED_BY_BACKEND | No |
| 40 | process-fee-reminders | none: built for a scheduler (`CRON_SECRET`) but no schedule exists | `POST /finance/fee-reminders/trigger` | SUPERSEDED_BY_BACKEND | No |
| 41 | process-notifications | none (HMAC-authenticated; no database webhook or schedule targets it) | `GET /internal/cron/comm-outbox` | SUPERSEDED_BY_BACKEND | No |
| 42 | seed-production-test-data | none; disabled by its own guard | none needed | DEAD | No |
| 43 | send-email | none (the backend `send-email` is a queue job name, `queues/processors/email.processor.ts:60`) | `POST /communications/email` | SUPERSEDED_BY_BACKEND | No |
| 44 | send-email-otp | none (retired: 410) | `POST /auth/verification/generate` | SUPERSEDED_BY_BACKEND | No |
| 45 | send-email-ses | none | `POST /communications/email` | SUPERSEDED_BY_BACKEND | No |
| 46 | send-invitation-email | NestJS, `queues/provisioning-attempt-reconciliation.helper.ts:149` (registry `EDGE.SEND_INVITATION_EMAIL.R1`) | n/a: NestJS is the caller | BACKEND_INVOKED | Yes, if invitation email is in the launch profile |
| 47 | send-invitation-sms | none | `POST /invitations/:id/resend` (channel parity for SMS not verified) | SUPERSEDED_BY_BACKEND | No |
| 48 | send-invitation-whatsapp | none | `POST /invitations/:id/resend` (channel parity for WhatsApp not verified) | SUPERSEDED_BY_BACKEND | No |
| 49 | send-payment-reminder | none | `POST /finance/fee-reminders/trigger` (backend delivery is `finance/finance-reminder-delivery.helper.ts`) | SUPERSEDED_BY_BACKEND | No |
| 50 | send-resume-email | none (retired: 410) | `POST /auth/signup-intents/send-resume` | SUPERSEDED_BY_BACKEND | No |
| 51 | send-sms | NestJS, `communication/communications-dispatch.helper.ts:156` and `finance/finance-reminder-delivery.helper.ts` (registry `EDGE.SEND_SMS.R1`) | n/a: NestJS is the caller | BACKEND_INVOKED | Yes, if SMS delivery is in the launch profile |
| 52 | send-verification-email | none (retired: 410) | `POST /auth/verification/resend` | SUPERSEDED_BY_BACKEND | No |
| 53 | send-whatsapp | NestJS, `finance/finance-reminder-delivery.helper.ts` (registry `EDGE.SEND_WHATSAPP.R1`); its own header says STUB | n/a: NestJS is the caller | BACKEND_INVOKED | Only if WhatsApp delivery is in the launch profile |
| 54 | store-integration-credentials | none | `POST /integrations/credentials`, `POST /settings/integrations/{sms,whatsapp,email}` | SUPERSEDED_BY_BACKEND | No |
| 55 | stripe-webhook | Stripe event delivery (`docs/api/WEBHOOKS.md:21`); settles through the backend's `/internal/stripe/*` routes | none public: the backend has internal settlement routes only | PROVIDER_WEBHOOK | Yes, if Stripe is in the launch profile |
| 56 | sync-bank-account | none; answers `bankIntegrationUnavailable` | none (no bank sync exists) | DEAD | No |
| 57 | test-email-connection | none | `POST /settings/integrations/email/test` | SUPERSEDED_BY_BACKEND | No |
| 58 | test-mpesa-connection | none | `POST /finance/settings/mpesa/test` | SUPERSEDED_BY_BACKEND | No |
| 59 | test-sms-connection | none | `POST /integrations/test/:type` | SUPERSEDED_BY_BACKEND | No |
| 60 | test-stripe-connection | none | `POST /finance/settings/stripe/test` | SUPERSEDED_BY_BACKEND | No |
| 61 | test-whatsapp-connection | none | `POST /integrations/test/:type` | SUPERSEDED_BY_BACKEND | No |
| 62 | verify-email-otp | none (retired: 410) | `POST /auth/verification/verify` | SUPERSEDED_BY_BACKEND | No |
| 63 | webauthn-authenticate | none | `POST /auth/passkeys/authentication/options` | SUPERSEDED_BY_BACKEND | No |
| 64 | webauthn-register | none | `POST /auth/passkeys/registration/options` | SUPERSEDED_BY_BACKEND | No |
| 65 | webauthn-verify | none | `POST /auth/passkeys/registration/verify` | SUPERSEDED_BY_BACKEND | No |
| 66 | webauthn-verify-auth | none | `POST /auth/passkeys/authentication/verify` | SUPERSEDED_BY_BACKEND | No |
| 67 | whatsapp-webhook | Meta WhatsApp Business webhooks; the portal shows its URL for the admin to paste (`WhatsAppConfigDialog.tsx:120`) | none public | PROVIDER_WEBHOOK | Only if inbound WhatsApp is in the launch profile |

## What the launch keeps

At most these 8 functions, and each one only if the release profile enables its provider or channel:
`stripe-webhook`, `mpesa-webhook`, `airtel-webhook`, `mtn-webhook`, `whatsapp-webhook` (provider webhooks), and
`send-invitation-email`, `send-sms`, `send-whatsapp` (invoked by NestJS). The other 59 have no caller and must
not be deployed at launch. Any of the 59 that is deployed on the hosted project today is an orphan to remove
(`docs/OWNER_ACTIONS.md` item 5).

Of the 22 functions fixed in the security rounds, only `stripe-webhook` is kept. The other 21 are
`SUPERSEDED_BY_BACKEND` (20) or `DEAD` (`sync-bank-account`).

## Contradiction found

`backend/src/common/edge-function-registry.helper.ts:11-13` says provider webhooks are `NOT_RETAINED` because
"NestJS owns raw-byte verification and no webhook function is deployed". The source disagrees for two of them:
subscription M-Pesa collection accepts only a `functions/v1/mpesa-webhook` callback URL
(`finance/subscription-mpesa-provider.helper.ts:43-45`), and Stripe settlement enters through the Edge
`stripe-webhook`, which calls the backend's `/internal/stripe/*` routes. No public NestJS route receives
Stripe or M-Pesa provider callbacks. Either the registry or the payment path has to change before launch.
This is an owner decision and is not changed here.

## Open questions

1. Taxonomy: `send-invitation-email`, `send-sms` and `send-whatsapp` are called by NestJS, which fits none of the
   five classes. Should they be a sixth class (`BACKEND_INVOKED`) in the retention list?
2. Provider webhooks: keep `stripe-webhook` and `mpesa-webhook` as Edge (and update the registry), or add public
   NestJS callback routes and retire them?
3. `compute-usage-snapshot` is `DEAD`, but `GET /owner/usage/history` reads `tenant_usage_snapshots`, and nothing
   in the backend writes that table. Is usage history in the launch profile?
4. Channel parity of `POST /invitations/:id/resend` for SMS and WhatsApp invitations was not checked.

## Independent verification (2026-11-28, clone `w-verify-edge-functions-local-runtime-1128`)

Re-derived for 15 functions: the 5 webhooks, the 3 backend-invoked senders, and 7 superseded ones
(`create-stripe-payment-intent`, `initiate-mpesa-payment`, `generate-receipt-pdf`,
`generate-subscription-invoice`, `get-attendance-report`, `bulk-import-execute`, `process-fee-reminders`).
The name search was re-run over `apps/portal/src`, `apps/flutter/lib`, `apps/marketing`, `packages/`
(both generated SDKs), `backend/src`, `supabase/migrations`, `backend/vercel.json` and `.github/`, with test
files excluded, plus a call-shape search (`functions/v1`, `functions.invoke`, `invokeEdge`, `FUNCTIONS_URL`).

Confirmed:

- No client calls a function. The only non-test client hit is `WhatsAppConfigDialog.tsx:120` (a URL shown
  for the Meta console). Flutter, marketing and `packages/` have no call shape.
- `supabase/migrations` has no `cron.schedule`, `net.http_post`/`pg_net` or `functions/v1`; the migration
  name hits are comments. `backend/vercel.json` crons name only `/api/v1/internal/*` routes.
- The three backend call sites are as listed. All three functions accept only the exact service-role key
  (`_shared/send-auth.ts` `authorizeServiceSendCaller` for `send-sms`/`send-whatsapp`, constant-time compare;
  `send-invitation-email` runs `authorizeSendCaller` and then refuses any non-service caller with 403).
  Anything else that holds the service-role key can call them; nothing else can.
- Route and authorization parity holds for `create-stripe-payment-intent` (`POST /finance/stripe/create-intent`:
  tenant-scoped invoice, roles resolved for the invoice's organization, parent/student linkage),
  `initiate-mpesa-payment` (`POST /finance/mpesa/initiate`, same helpers), `generate-receipt-pdf`
  (`POST /finance/receipts/pdf` with `organizationScope`) and `get-attendance-report`
  (`GET /analytics/reports/attendance`: tenant and `organization_id` predicates).

Disagreements (corrections to the table above):

1. Provider webhooks (rows 5, 35, 36, 55, 67). The table says "Yes, if <provider> is in the launch profile".
   A second backend source besides the registry says the opposite:
   `backend/src/integrations/provider-callback-contract.helper.ts` `LEGACY_PROVIDER_CALLBACK_ENTRY_POINTS`
   lists all five Edge webhooks and `POST /internal/mobile-money/settle` as entry points outside the provider
   callback contract, of which "none may be deployed or admitted until rebuilt under FR-001..FR-005". Also,
   "No public NestJS route receives Stripe or M-Pesa provider callbacks" is incomplete: two NestJS intake
   routes exist, `POST /integrations/callbacks/:providerOperation` and
   `POST /payments/providers/:operationId/callbacks`, both disabled unless the operation is admitted
   (no Stripe or M-Pesa adapter was checked). The five webhooks are therefore an owner decision, not a
   conditional "Yes".
2. `process-fee-reminders` (row 40) is only partly superseded. `POST /finance/fee-reminders/trigger` is a
   manual, per-tenant, finance-role trigger. The Edge function was the scheduled path, and the backend has no
   scheduled reminder run (no cron in `backend/vercel.json`). Neither runs reminders automatically today.
3. `bulk-import-execute` (row 7) is only partly superseded. `POST /import/bulk/jobs` accepts
   `entityType` `students` or `staff` only (`import/dto/bulk-import.dto.ts`); the Edge function also imports
   `parents`, which has no backend replacement. The portal wizard imports only students and staff, so no
   launch journey loses a caller.
4. `generate-subscription-invoice` (row 22): `POST /owner/billing/generate-invoice` does the same job
   (plan instance checked against the JWT tenant, period-keyed advisory lock, tax config) but admits only
   `OWNER`, while the Edge function admitted tenant finance/admin roles and `platform_admin`. Narrower, not
   missing.

None of the four changes the "no client caller" result or the "do not deploy" answer for rows 7, 22 and 40.
