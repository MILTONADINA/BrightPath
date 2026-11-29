# Sub-processor list (draft, unreviewed by counsel)

Status: DRAFT. Derived from code and configuration on this branch. It is not a
legal document, not approved, and not a contract annex. Counsel and the owner
must review it (`docs/product/owner-decisions/LB-08-LEGAL-PRIVACY.md`).

Scope: every external service that the repository code or the decided launch
configuration can send personal data to. Release profile:
`FIRST_SCHOOL_PORTAL_V1` (a draft, unapproved profile:
`docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md:1-10`).

How to read the "Status" column:

- PROPOSED IN V1: the draft profile names it for the first school.
  The owner has not closed the decision.
- CATALOGUED, OFF: the code can call it. The draft profile turns it off.
  Nothing is sent unless an operator sets the named key.
- CANDIDATE: only if the owner picks a host that uses it.

## 1. Where the production host stands

The production host is not decided. The owner suspended the choice on
2026-11-07 (`docs/product/owner-decisions/OWNER_DECISIONS_2026-11-07.md:66-75`).
The draft profile lists Vercel and Supabase as hosts
(`FIRST_SCHOOL_PORTAL_V1.md:299`). ADR-009 (one Oracle VM, Cloudflare Tunnel,
Caddy) is "a candidate analysis, not an accepted target"
(`OWNER_DECISIONS_2026-11-07.md:72`). So rows 1 to 4 and rows 9 to 11 below
depend on a decision that does not exist yet.

Production holds synthetic data only until counsel clears ADR-009
precondition 2 for the school's country
(`OWNER_DECISIONS_2026-11-07.md:61`, `FIRST_SCHOOL_PORTAL_V1.md:27`).

## 2. List

| # | Service | Purpose | Data classes sent (code path) | Status in FIRST_SCHOOL_PORTAL_V1 | Region / transfer |
| --- | --- | --- | --- | --- | --- |
| 1 | Vercel (hosting, serverless runtime, runtime logs) | Runs the portal, backend and marketing; the backend log line is the source of the `backend_request` signal | All request and response content passes through the runtime. Log fields: requestId, method, routeTemplate, status, durationMs, releaseSha, tenantId, userId (`backend/src/privacy-rights/telemetry-signal-inventory.ts:62-71`) | CANDIDATE. Named in the profile (`FIRST_SCHOOL_PORTAL_V1.md:299`); host choice suspended | Portal and marketing pinned to `iad1` (`apps/portal/vercel.json:6-8`, `apps/marketing/vercel.json:5`). The backend config sets no region. Backend region: TO BE ESTABLISHED |
| 2 | Supabase (hosted PostgreSQL, Auth, Storage) | Database, identity provider behind the BFF | Every application record (staff, learner, academic, attendance, finance, audit); staff email and password credentials in Auth. Classes: `FIRST_SCHOOL_PORTAL_V1.md:245-259` | CANDIDATE. Named in the profile (`:299-300`). The self-host option replaces it with a local stack (`deploy/selfhost/docker-compose.yml:106`, GoTrue) | Region not recorded in the repository (`LB-08-LEGAL-PRIVACY.md`, provider table). TO BE ESTABLISHED |
| 3 | Resend (transactional email) | Invitation and recovery mail | Recipient address, from, subject, html and text bodies (`backend/src/communication/email/email-resend-transport.helper.ts:33,46-52`). Edge functions also call it (`supabase/functions/send-email/index.ts:162`, `supabase/functions/send-invitation-email/index.ts:158`) | PROPOSED IN V1. `OWNER-PROVIDER-001` recommends Option A, one email provider; its status is OPEN (`OWNER-PROVIDER-001.md:1-9`). Selected only when `EMAIL_TRANSPORT=resend` (`deploy/selfhost/docker-compose.yml:316-319`); a release-restricted runtime refuses it (`email-resend-transport.helper.ts:60-65`) | TO BE ESTABLISHED: Resend account region, set by the owner at sign-up |
| 4 | Sentry (backend crash reports) | Scrubbed backend error reports | Allowlist only: exceptionClass, frames, routeTemplate, releaseSha, opaqueIds (`backend/src/privacy-rights/telemetry-release-manifest.ts:46-52`). Breadcrumbs, traces and replay are never sent (`backend/src/common/monitoring/sentry.service.ts:1-12`) | PROPOSED IN V1 after the seeded-canary test: profile row 54 (`FIRST_SCHOOL_PORTAL_V1.md:140`). Inventory status is DRAFT with no approval receipt (`telemetry-release-manifest.ts:40-42`). Kill switch: unset `SENTRY_DSN` (`sentry.service.ts:75-77`) | Residency `null` in the manifest (`telemetry-release-manifest.ts:55`). TO BE ESTABLISHED |
| 5 | Backup targets: Cloudflare R2 and Oracle Object Storage (via rclone) | Off-site copies of the database backup | Whole database and Storage objects, encrypted with AES-256-CBC and an HMAC before leaving the host (`deploy/selfhost/backup/pg-dump-hourly.sh:2-3`). The provider holds ciphertext only. Targets: `deploy/selfhost/backup/rclone.conf.example:5-22` | CANDIDATE. Only if the self-host option is chosen. No remote is configured in the repository | TO BE ESTABLISHED: bucket regions, owner account |
| 6 | GitHub (Actions artifact) | Daily database dump artifact | Whole database, public-key encrypted with age before upload; kept 7 days (`.github/workflows/backup-database.yml:114,121-127`). The workflow refuses to upload without `BACKUP_AGE_RECIPIENT` (`:103-106`) | CATALOGUED. `LB-08-LEGAL-PRIVACY.md` calls the dump unencrypted; the workflow now encrypts it. The owner record says the job failed at `pg_dump` since 2026-09-12 (`OWNER-OPS-001.md`, Facts). Whether it runs for real data: TO BE ESTABLISHED | GitHub region: TO BE ESTABLISHED |
| 7 | Cloudflare (Tunnel, DNS, Pages) | Edge for the ADR-009 candidate | Traffic to the portal and API transits the Tunnel (`deploy/selfhost/docker-compose.yml:440-442`; `docs/ops/SELFHOST_RUNBOOK.md:58-80`) | CANDIDATE only (ADR-009 not accepted) | TO BE ESTABLISHED |
| 8 | Anthropic (AI drafting) | Message, homework and translation drafts | The free text a user types: audience, context, text to translate (`backend/src/ai/ai.service.ts:71-77,174-177`; client at `backend/src/ai/ai-client.ts:22,43`) | CATALOGUED, OFF. "AI: Off for this tenant" (`FIRST_SCHOOL_PORTAL_V1.md:304`). Sent only if `ANTHROPIC_API_KEY` is set (`ai-client.ts:22-27`) | Not applicable while off |
| 9 | Africa's Talking (SMS) | SMS invitations and notices | Recipient phone number and message text (`supabase/functions/send-sms/index.ts:302`, the request body carries `to` and `message`) | CATALOGUED, OFF ("SMS, WhatsApp, push: None", `FIRST_SCHOOL_PORTAL_V1.md:303`) | Not applicable while off |
| 10 | Meta WhatsApp Cloud API (graph.facebook.com) | WhatsApp messages | Recipient number and text body (`supabase/functions/send-whatsapp/index.ts:337,521-529`); credential claim check (`backend/src/settings/settings-comms-whatsapp-claim.helper.ts:153`) | CATALOGUED, OFF (`FIRST_SCHOOL_PORTAL_V1.md:303`) | Not applicable while off |
| 11 | Firebase Cloud Messaging | Push wake hint | Device tokens, notification category and id only. No title or body (`backend/src/notifications/notification-push.service.ts:109` and the payload built just above it) | CATALOGUED, OFF (`FIRST_SCHOOL_PORTAL_V1.md:303`) | Not applicable while off |
| 12 | Stripe | Card payment | Payment-intent request (`backend/src/finance/stripe-payment-intent-request.helper.ts:22`). Field list beyond amount and idempotency key: TO BE ESTABLISHED by reading the caller | CATALOGUED, OFF. "Payments: None" (`FIRST_SCHOOL_PORTAL_V1.md:302`) | Not applicable while off |
| 13 | Safaricom M-Pesa (Daraja) | Mobile-money payment | Payer phone number and invoice id (`backend/src/finance/mpesa-stk-push.helper.ts:47,78-82`) | CATALOGUED, OFF (`FIRST_SCHOOL_PORTAL_V1.md:302`) | Not applicable while off |
| 14 | MTN MoMo | Mobile-money payment | Status query (`backend/src/finance/payment-provider-query-http.helper.ts:263`). Initiation: `supabase/functions/initiate-mtn-payment/provider.ts:77-78`. Field list: TO BE ESTABLISHED | CATALOGUED, OFF | Not applicable while off |
| 15 | Airtel Money | Mobile-money payment | Status query (`backend/src/finance/payment-provider-query-http.helper.ts:350`). Field list: TO BE ESTABLISHED | CATALOGUED, OFF | Not applicable while off |
| 16 | SendGrid | Fallback email in Edge functions | Same email fields as row 3 (`supabase/functions/send-email/index.ts:187`, `supabase/functions/send-invitation-email/index.ts:185`) | CATALOGUED, OFF. Not named by any owner decision | Not applicable while off |

## 3. Telemetry that is not a sub-processor today

- Portal telemetry is off. A test fails if any portal source imports PostHog,
  Sentry, LogRocket, Datadog or Bugsnag, or if their hosts return to the CSP
  (`apps/portal/src/tests/security/telemetry-off.test.ts:3-9`).
  The `LB-26-TELEMETRY.md` description of portal Sentry and PostHog is out of
  date on this branch: `apps/portal/package.json` lists neither.
- The self-host CSP allows only `'self'` for connections
  (`deploy/selfhost/Caddyfile:43,49`).
- The root Vercel config carries two CSP headers. The one at line 60 still
  lists Stripe and a Supabase host. The one at line 64 lists only the backend.
  If Vercel is chosen, prune the first to the enabled providers.

## 4. Rules for changing this list

1. Add a row before any provider key is set in an environment that holds
   personal data.
2. A provider may be marked "enabled" only with the owner's decision record,
   not with a profile draft.
3. Re-derive the list with the commands in the evidence record
   (`docs/evidence/tierb-docs-pack-20261129.md`).

## Open facts

TO BE ESTABLISHED items. Each goes to the launch packet.

1. TO BE ESTABLISHED: the production host (Vercel plus Supabase, or ADR-009 self-host). Who: the owner.
2. TO BE ESTABLISHED: the Supabase project region. Who: the owner, from the project settings.
3. TO BE ESTABLISHED: the Vercel backend region. Who: the owner, from the project settings.
4. TO BE ESTABLISHED: whether the email provider is Resend (OWNER-PROVIDER-001 is OPEN) and its account region. Who: the owner.
5. TO BE ESTABLISHED: the Sentry project region and whether Sentry is enabled at all (inventory is DRAFT). Who: the owner.
6. TO BE ESTABLISHED: the off-site backup targets, accounts and regions. Who: the owner.
7. TO BE ESTABLISHED: whether the GitHub backup artifact runs against real data, and its region. Who: the owner.
8. TO BE ESTABLISHED: the lawful basis and the cross-border transfer mechanism for each enabled row. Who: counsel, per tenant country.
9. TO BE ESTABLISHED: the data processing agreement status with each enabled provider. Who: the owner and counsel.
10. TO BE ESTABLISHED: the exact request fields for Stripe, MTN MoMo and Airtel Money. Who: an engineer, by reading the callers, if the owner ever enables payments.
11. TO BE ESTABLISHED: the school's country, which fixes which rows need a transfer analysis. Who: the owner, at tenant onboarding.
12. TO BE ESTABLISHED: whether SendGrid is wanted or should be removed from the Edge functions. Who: the owner.
