# Runbook: mail provider outage

Status: DRAFT. Not rehearsed. Production concern #157. Single point: SPOF-05 in
`docs/ops/SPOF_REGISTER.md`.

This runbook covers a provider that is down, rejecting, or throttling. For a stuck queue or a
provider that answers but whose results are unknown, use `COMMUNICATION_OUTBOX.md` as well: it
holds the rule that an indeterminate send is never resent by hand.

## 1. Which component sends mail (read this first)

Four separate paths exist. The code does not settle which one carries invitation and recovery
mail in a production runtime, so section 2 starts by finding out.

| Path | Used for | Where it is configured | Works in a production runtime? |
|---|---|---|---|
| Sign-in service mailer (GoTrue SMTP) | Provider-side sign-in, recovery and invitation mail | Supabase project Auth settings (hosted, `docs/ops/LAUNCH_PACKET.md` row 20); on self-host `GOTRUE_SMTP_*` (`deploy/selfhost/docker-compose.yml:104-110`) | Yes, it is outside the backend |
| Backend system email through Resend | Backend-issued setup, recovery and verification links | `EMAIL_TRANSPORT=resend`, `RESEND_API_KEY` (`backend/src/communication/email/email-resend-transport.helper.ts:30-33`) | No. A release-restricted runtime refuses to boot with it selected (`:60-65`) and returns no config (`:68-72`). `isReleaseRestrictedRuntime` is true for any `NODE_ENV` other than `development` or `test`, and on Vercel (`backend/src/common/guards/release-admission.guard.ts:174-188`) |
| Backend system email boundary | The same links, through the reservation and recheck boundary | `SYSTEM_EMAIL_ENABLED=true` plus further variables | No. It returns no policy when the runtime is release-restricted (`backend/src/communication/email/system-email/system-email-config.helper.ts:5-9`) |
| Communication outbox | Tenant messages (disabled in the first profile) | Cron `comm-outbox`, provider settings | Not in the first profile (`FIRST_SCHOOL_PORTAL_V1.md` list C: messaging disabled) |

`docs/ops/LAUNCH_PACKET.md` row 8 says the backend sends invitation and recovery mail through
Resend. The code above says it cannot in a production runtime until a signed release profile
admits it. One of them is out of date. UNVERIFIED: which path delivers the first school's mail.
Do not promise a recovery time until the owner has tested one invitation and one recovery mail
on production (`LAUNCH_PACKET.md` row 20, "Send one test invitation and one recovery email").

## 2. Trigger and first checks

Trigger: a user reports no invitation, recovery or verification mail; the provider status page
shows an incident; the provider dashboard shows bounces, blocks or a daily cap reached (the free
tier caps at 100 mails a day: `LAUNCH_PACKET.md` row 27).

1. Write T0 (UTC). Do not ask users to retry in a loop: every attempt consumes a budget (login
   and ceremony budgets are keyed per identifier, see SEC-047 in the security lab ledger, an
   external file).
2. Decide which path (section 1) was used for the failed mail. Evidence: the sign-in service's
   own logs for the first path; the backend log line for the others.
3. Check the provider status page and the provider dashboard (account, sending domain state,
   API key state, plan limit). These are provider actions, not repository commands.
4. Check the sending domain records in DNS (SPF, DKIM, DMARC). A removed or edited record is the
   usual cause after a DNS change (`DNS_CUTOVER.md`). For example `dig +short TXT <domain>` and
   `dig +short TXT <selector>._domainkey.<domain>`: standard commands, not repository tooling.
5. If the outbox is in use, read the signals: `GET /internal/cron/comm-signals`
   (`backend/src/communication/cross-cutting/comm-signals.controller.ts:15`,
   protected by the cron secret) and the thresholds in `COMMUNICATION_OUTBOX.md`. No signal pages
   anyone today (`SPOF-11`).

## 3. Contain

- Stop the harm, not the queue. A provider outage must not lead to duplicate mail when it
  returns. The Resend transport sends an `Idempotency-Key` derived from the reserved effect id
  (`email-resend-transport.helper.ts:15,118`), so a repeated attempt of the same effect does
  not make a second message at the provider. Do not copy, requeue or re-create an operation by
  hand (`COMMUNICATION_OUTBOX.md`, invariant 1).
- Kill switch for the system email boundary: set `SYSTEM_EMAIL_ENABLED` to anything other than
  exactly `true`. The code reads it on every send (`system-email-config.helper.ts:14`), but a
  hosted platform applies an environment change only with a redeploy: expect minutes, not seconds.
- Turning mail off for the self-host stack: unset `EMAIL_TRANSPORT` (`deploy/selfhost/docker-compose.yml:319-321`).
- No second provider exists. Do not repoint the transport at another service: the code names
  Resend as the single provider and a different one has no reviewed adapter. `NOT YET POSSIBLE`
  to fail over.

## 4. Recover

1. Fix the cause at the provider (key, plan, domain verification, throttle). For a rotated or
   revoked API key follow `KEY_ROTATION.md` section 3 (provider keys).
2. Verify (section 5).
3. Tell affected users to request the mail again, once. For invitations, the administrator can
   cancel and reissue: `POST /.../:id/revoke` is `BP-INVITATION-REVOKE-001`
   (`backend/src/identity/identity-invitations.controller.ts:133`). Reissue has an open defect
   that replays a stored intent before checking authority (SEC-035, external ledger), so check
   the administrator still holds the authority.
4. Users who cannot receive mail at all: `NOT YET POSSIBLE` to set up or recover an account by
   another route. The operator reset procedure does not exist (security lab item 31, external).

## 5. Verification

- Send one real test message end to end on the path that failed: one recovery request for a
  synthetic account, then confirm it arrives and that the link opens the portal origin only.
- Provider dashboard: delivered, not bounced.
- Outbox, if used: `comm_outbox_oldest_age_seconds` returns below 10 minutes
  (`COMMUNICATION_OUTBOX.md`, signals table).
- Local staging check without a provider: the local overlay delivers the one email operation to
  a local mail catcher (`deploy/selfhost/docker-compose.yml:327`).

## 6. Rollback

Set the changed variable back to its previous value and redeploy. A mail sent while the wrong
setting was live cannot be recalled. If a message went to a wrong address, treat it as a
possible personal-data event and open `PERSONAL_DATA_BREACH.md`.

## 7. Open items

1. Which path delivers production mail (section 1): owner and an engineer.
2. A second provider and its adapter: owner decision under OWNER-PROVIDER-001 (status OPEN).
3. An alert when mail stops: none exists (`SPOF-11`).
