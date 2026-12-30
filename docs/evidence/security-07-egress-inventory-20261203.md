# Security item 7: outbound traffic inventory (egress allowlist and SSRF guard)

Date: 2026-12-03. Branch: feature/sec-07-egress-ssrf-20261203. Scope: every outbound network call site in `backend/src` and `supabase/functions` (non-test source).
Source of the call-site rows: the scanner in `backend/src/common/egress-census.spec-helper.ts`, whose per-file counts are pinned by `backend/src/common/egress-census.spec.ts`. Line numbers are at this commit.

## 1. Destinations a tenant, request or queued job can influence (all go through ONE guard)

The one guard is `vetProviderEgress` / `providerEgressGet` (`backend/src/finance/provider-egress.helper.ts`) and the pinned webhook transport (`backend/src/queues/provider-webhook-delivery.helper.ts`), both built on the single address list in `backend/src/common/ssrf-guard.ts` and `vetDestinationUrl` in `backend/src/common/graph-provider-webhook-delivery-policy-helper.ts`. They refuse non-https, userinfo, non-public IPv4/IPv6 (IPv4-mapped, NAT64, 6to4, decimal/octal/hex/short host forms), pin the socket to the one vetted address, and refuse any 3xx.

| Site | Who controls the URL | Guard before this change | Guard now |
|---|---|---|---|
| backend/src/queues/processors/import.processor.ts (file download) | queued job data `fileUrl` (caller/tenant) | `assertSafeFetchUrl` then bare `fetch(safeUrl)`: re-resolves at connect (rebinding window) and follows redirects | **FIXED**: `providerEgressGet` (vet, pin, no redirect, 16 MiB body cap, 30 s timeout) |
| backend/src/finance/momo-request-to-pay.helper.ts | tenant gateway `collection_url` | `vetProviderEgress` (INV-SEC-081) | unchanged |
| backend/src/finance/payment-provider-query-http.helper.ts (MTN/Airtel status) | tenant gateway `collection_url` | `providerEgressGet` | unchanged |
| backend/src/platform/platform-webhook-test.service.ts | tenant webhook URL | `resolveAndVet` + `pinnedHttpsPost` | unchanged |
| backend/src/queues/provider-webhook-delivery.service.ts, processors/webhook.processor.ts | tenant webhook URL | `resolveAndVet` + `pinnedHttpsPost` | unchanged |
| backend/src/integrations/integrations-webhooks-ceremony.helper.ts, integrations-webhooks-keys.service.ts | tenant webhook URL (verification ceremony) | `resolveAndVet` / pinned transport | unchanged |
| backend/src/integrations/integrations-messaging-test.service.ts (SMTP test, line 124) | tenant `smtpHost`, `smtpPort` | `resolveSafeSmtpAddress`: resolve once, refuse non-public, connect to the vetted IP literal | unchanged. Residual: the port is tenant-chosen (a public host's open ports can be probed); no internal reach |
| backend/src/alumni/alumni-job-destination.helper.ts, finance/dto/configure-payment-gateway.dto.ts | tenant URL fields validated at write time; stored, not fetched here | `assertSafeFetchUrl` / `isBlockedAddress` (validation only) | `assertSafeFetchUrl` now also refuses userinfo |
| backend/src/platform/tenant-lifecycle/domain-proof.port.ts | none: provider adapter unconfigured in release 1 | contract requires `assertSafeFetchUrl` | unchanged |

Not outbound at all: tenant URL fields in `lms-submission-payload.helper.ts` and `alumni-job-destination.helper.ts` are stored and rendered, never fetched server-side.

## 2. Every other outbound call site (constant or operator-configured destination, none tenant-controlled)

These are the census allowlist entries. The census spec fails if a file outside this list gains a site, or a listed file gains one.

| file:line | Destination class | Reason / current guard |
|---|---|---|
| backend/src/ai/ai-client.ts:2 | platform-config | Anthropic SDK client built from the operator ANTHROPIC_API_KEY; no tenant URL |
| backend/src/auth/bff-provider-exchange.helper.ts:65 | platform-config | Supabase Auth origin from platform config |
| backend/src/auth/native-provider-revocation-helper.ts:48 | platform-config | Supabase Auth origin from platform config |
| backend/src/auth/supabase-jwks.helper.ts:102 | platform-config | Supabase Auth origin from platform config; redirect: 'error' |
| backend/src/auth/web-ceremonies/gotrue-ceremony-provider.helper.ts:60 | platform-config | Supabase Auth origin from platform config |
| backend/src/auth/web-ceremonies/gotrue-mfa-provider.helper.ts:38 | platform-config | Supabase Auth origin from platform config |
| backend/src/communication/communication-broadcast-dispatch.util.ts:60 | not-network | a local paging callback parameter named fetch |
| backend/src/communication/email/email-resend-transport.helper.ts:113 | constant | RESEND_SEND_URL literal https://api.resend.com/emails |
| backend/src/communication/email/email-smtp-sink.helper.ts:70 | platform-config | SMTP host and port come from operator SMTP_HOST / SMTP_PORT for the local mail catcher, never tenant data |
| backend/src/files/usage/files-read-storage.adapter.ts:61 | platform-config | fetches a signed URL the platform itself just minted for its own storage bucket |
| backend/src/finance/finance-gateway-settings.service.ts:2,167,172 | constant | Daraja origin from a literal sandbox/production pair; and the Stripe balance origin is a literal |
| backend/src/finance/momo-request-to-pay.helper.ts:1,120 | mixed | tenant collection_url goes through vetProviderEgress; the axios import and post carry the vetted pinned agent |
| backend/src/finance/mpesa-stk-push.helper.ts:1,53,70 | constant | Daraja origin from a literal sandbox/production pair |
| backend/src/finance/payment-provider-query-http.helper.ts:137,156,196,271,311,352,365 | mixed | a tenant collection_url uses providerEgressGet; the other six sites target the literal Daraja, MTN and Airtel origins |
| backend/src/finance/provider-egress.helper.ts:1 | guard | the vetted, pinned, no-redirect HTTPS transport (INV-SEC-081) |
| backend/src/finance/stripe-payment-intent-request.helper.ts:1,21 | constant | Stripe API origin is a literal |
| backend/src/finance/stripe-pending-intent.helper.ts:2,48 | constant | Stripe API origin is a literal |
| backend/src/finance/stripe-refund-provider.helper.ts:1,171 | constant | Stripe API origin is a literal |
| backend/src/finance/subscription-mpesa-provider.helper.ts:175,198 | constant | Daraja origin from a literal sandbox/production pair |
| backend/src/finance/subscription-stripe-provider.helper.ts:1,145,177 | constant | Stripe API origin is a literal |
| backend/src/financial/financial-mpesa-daraja.helper.ts:13 | constant | base URL parameter is always the literal Daraja origin chosen by its caller |
| backend/src/financial/financial-mpesa-initiation.helper.ts:233 | constant | base URL argument is the literal Daraja origin chosen from the gateway sandbox flag |
| backend/src/financial/financial-mpesa-status.service.ts:89 | constant | mpesaBaseUrl is a literal Daraja origin chosen by the MPESA_ENVIRONMENT flag |
| backend/src/integrations/integrations-messaging-test.service.ts:2,79,124,178 | constant | the Africa's Talking and Graph origins are literals; the SMTP test vets and pins its resolved address (resolveSafeSmtpAddress) before createTransport |
| backend/src/integrations/integrations-test.service.ts:7,108,143,177 | constant | Daraja, Airtel and Stripe test origins are literals chosen by an environment flag |
| backend/src/integrations/integrations.module.ts:30 | constant | registers the Nest HttpModule only; the injecting services are listed individually |
| backend/src/platform/platform-bulk.util.ts:33 | not-network | a local paging callback parameter named fetch |
| backend/src/queues/provider-webhook-delivery.helper.ts:2 | guard | the pinned-address webhook transport and resolver (feature 76 FR-004) |
| backend/src/settings/settings-comms-whatsapp-claim.helper.ts:187 | constant | default transport for the literal graph.facebook.com origin; the tenant phone-number id is URL-encoded into the path |
| backend/src/tertiary/tertiary-db.helper.ts:152 | not-network | a local database-reader callback named fetch |
| supabase/functions/_shared/canonical-mobile-money-settlement.ts:166 | platform-config | POSTs to the platform backend URL from the function environment |
| supabase/functions/_shared/canonical-provisioning.ts:127 | platform-config | POSTs to the platform backend URL from the function environment |
| supabase/functions/_shared/canonical-stripe-settlement.ts:293 | platform-config | POSTs to the platform backend URL from the function environment |
| supabase/functions/_shared/mpesa-stk-query.ts:155,335 | constant | Daraja origin from a literal sandbox/production pair |
| supabase/functions/create-stripe-payment-intent/index.ts:4 | constant | Stripe SDK client; the SDK targets api.stripe.com |
| supabase/functions/initiate-airtel-payment/index.ts:50 | constant | default transport; the Airtel origin is a literal chosen by an environment flag |
| supabase/functions/initiate-mpesa-payment/index.ts:462,513 | constant | Daraja origin from a literal sandbox/production pair |
| supabase/functions/initiate-mtn-payment/index.ts:55 | constant | default transport; mtnBaseUrl returns one of two literal MTN origins |
| supabase/functions/mtn-webhook/provider-status.ts:94 | constant | default transport for a re-query against the literal MTN origins with server-held credentials |
| supabase/functions/onboarding-standalone/canonical-proxy.ts:181 | platform-config | proxies to the platform backend URL from the function environment |
| supabase/functions/send-email-ses/index.ts:3 | platform-config | AWS SES SDK client; region and credentials come from the function environment |
| supabase/functions/send-email/index.ts:162,187 | constant | literal api.resend.com and api.sendgrid.com origins |
| supabase/functions/send-invitation-email/index.ts:158,185 | constant | literal api.resend.com and api.sendgrid.com origins |
| supabase/functions/send-sms/index.ts:301,354 | platform-config | Africa's Talking origin is a literal; the Infobip origin is the operator INFOBIP_BASE_URL environment value |
| supabase/functions/send-whatsapp/index.ts:336 | constant | literal graph.facebook.com origin and a fixed API version |
| supabase/functions/store-integration-credentials/whatsapp-claim.ts:142,210 | constant | default transport for the literal graph.facebook.com origin; the id is URL-encoded |
| supabase/functions/stripe-webhook/index.ts:4 | constant | Stripe SDK client used for signature verification; the SDK targets api.stripe.com |
| supabase/functions/test-email-connection/index.ts:69,82 | constant | literal api.resend.com and api.sendgrid.com origins |
| supabase/functions/test-mpesa-connection/index.ts:189 | constant | Daraja origin from a literal sandbox/production pair |
| supabase/functions/test-sms-connection/probe.ts:36 | platform-config | default transport; probe origins are literals or the operator Infobip base URL |
| supabase/functions/test-stripe-connection/index.ts:3 | constant | Stripe SDK client; the SDK targets api.stripe.com |
| supabase/functions/test-whatsapp-connection/index.ts:80 | constant | literal graph.facebook.com origin; the phone-number id is URL-encoded |

## 3. Findings

1. FIXED. Import worker: check-then-fetch with redirect following (`import.processor.ts`). Proof: `egress-guard.refusal-classes.spec.ts` import cases; mutation proofs in INV-SEC-098.
2. FIXED. `assertSafeFetchUrl` accepted userinfo (`https://public.example@10.0.0.1/`). It now throws `credentials in the URL are not allowed`.
3. FIXED (class). Nothing stopped a new unguarded call site: the census spec now does.
4. NOT CHANGED, low. `supabase/functions/send-whatsapp/index.ts:337` interpolates the tenant-configured `phoneNumberId` into the path of the literal graph.facebook.com origin without encoding (the backend and the test function do encode). It cannot change the host; it can steer the path within Graph. Left for the owner of that function.
5. NOT CHANGED, note. SMTP test accepts any tenant port on a public host.
6. Edge functions: no destination is tenant- or request-controlled. Origins are literals or operator environment values (`INFOBIP_BASE_URL`, backend URL). Edge functions therefore carry no tenant-URL guard; the census still pins their sites so a new tenant-influenced fetch cannot appear unnoticed. A Deno copy of the guard is NOT needed today and was not added.
7. Reachability note: `ssrf-guard.ts` is Node-only; `supabase/functions` cannot import it, so any future tenant-URL fetch in an edge function must route through the backend instead.
