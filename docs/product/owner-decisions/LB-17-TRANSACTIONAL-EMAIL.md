# LB-17 — Which provider, domain and sender deliver account mail

| Field | Value |
| --- | --- |
| Decision IDs | census LB-17 (the single email operation); [OWNER-PROVIDER-001](OWNER-PROVIDER-001.md) Option A; [OWNER-INVITE-001](OWNER-INVITE-001.md); depends on LB-29 (domain and DNS) |
| Accountable | Product, operations and legal owners (the owner) |
| Status | OPEN — the code is delivered and **disabled**; nothing is sent until this is answered |
| Unblocks | Account setup, invitation and password-recovery mail for the first school; the real-mail evidence in the release profile |

## Question

Which email provider sends BrightPath's account setup, invitation and password
recovery mail, from which verified domain and sender address?

## Facts

- **One operation exists.** Account setup, invitation, recovery and the
  password-changed notice all go through one NestJS operation
  (`backend/src/transactional-mail/`, clause `INV-SEC-031`). No NestJS flow uses
  the Edge function `send-invitation-email` or Supabase `inviteUserByEmail`
  any more: the provisioning saga creates the account and issues its own
  single-use setup link. The Edge functions that still reference
  `send-invitation-email` (for example `onboarding-group`) remain in the source
  tree but are contained (hosted Edge entrypoints answer 503) and leave with the
  Edge surface. Application code sees only a port; a provider is an adapter
  behind it.
- **Adapters.** `disabled` (the default), `capture` (an in-memory outbox for
  tests and local proof, refused when `NODE_ENV=production` or any Vercel
  environment) and `resend` (wraps the integrated Resend client; needs an
  explicit sender and key). A fourth provider is one new file that must pass the
  shared adapter conformance suite (`backend/test/support/transactional-mail-contract.ts`).
- **What "disabled" does.** `TRANSACTIONAL_MAIL_PROVIDER` unset means: the
  recovery request answers a plain "not available" before any account lookup;
  no account-setup link is issued (the provisioned account waits for its link);
  creating or re-sending an invitation sends nothing and reports
  `EMAIL_NOT_CONFIGURED`, so the inviter can re-send once mail is enabled.
- **Links.** Every link is built only from `BFF_PORTAL_ORIGIN` (exact HTTPS
  origin) with the single-use token in the URL **fragment** (`/set-password`,
  `/reset-password`, `/accept-invitation`), so it never reaches a server log,
  a Referer header or analytics.
- **Hosted Supabase Auth mail is no longer needed by these flows**, so a custom
  SMTP server for hosted Auth (a Pro feature) is not required for them. The
  public GoTrue endpoints (for example `/auth/v1/recover`) stay callable with
  the public anon key until the hosted project's email provider is switched off;
  that is a hosted-settings change (owner action, no live change was made here).
- **Provider limits to verify before relying on them.** The June 2026 snapshot in
  OWNER-PROVIDER-001 lists Resend's free tier at 3,000 messages per month and
  100 per day. A first-school cohort sits well below that; one outage of the
  provider leaves a link issued but undelivered, which the code reports as
  "delivery in doubt" and the reconciliation queue re-dispatches.
- **Not built (needs the provider chosen):** bounce and complaint handling,
  delivery receipts, and a suppression list. Sent means "accepted by the
  provider", never "delivered".
- **Lifetimes are safety rails, not decisions.** Recovery links are bounded
  between 60 seconds and 7 days and setup links between 60 seconds and 30 days;
  there is no default, the deployment must set them
  (`BFF_RECOVERY_LINK_SECONDS`, `BFF_SETUP_LINK_SECONDS`). OWNER-INVITE-001
  recommends 72 hours for invitations and is still open.

## Options

| Option | Consequence |
| --- | --- |
| **A. Resend, from a BrightPath-verified domain** | Reuses the integrated provider and the adapter already in the code. Owner actions: create the account, verify the sending domain (LB-29: SPF, DKIM and DMARC records), create a send-only API key, then set `TRANSACTIONAL_MAIL_PROVIDER=resend`, `TRANSACTIONAL_MAIL_FROM`, `RESEND_API_KEY` and `BFF_PORTAL_ORIGIN` in the deployment. One subprocessor to list for counsel (LB-08) |
| B. Amazon SES | Lowest unit cost at volume; needs a new adapter (one file plus the conformance suite), an AWS account, production-access approval and a region decision |
| C. Postmark | Strong deliverability for transactional mail; a new adapter, a new subprocessor and per-message pricing |
| D. The school's or a relay's SMTP | No new vendor, but BrightPath would hold SMTP credentials and own deliverability; a new adapter |
| E. Keep mail disabled | Accounts cannot be activated, invitations cannot be accepted and recovery cannot be requested: the first school cannot start |

## Recommendation

**Option A**, matching OWNER-PROVIDER-001: it is the only provider whose adapter
exists, it keeps one email subprocessor, and the verified domain is needed under
any option. Choose the sender address with the domain (for example
`BrightPath <noreply@<your-verified-domain>>`); the recovery and setup wording
is in `transactional-mail.templates.ts` and can be reviewed before enabling.

## Until decided

`TRANSACTIONAL_MAIL_PROVIDER` stays unset (disabled). Recovery answers "not
available", setup issues no link and invitations report `EMAIL_NOT_CONFIGURED`.
The portal shows that state instead of a dead form.

## How to answer

"Mail: Option A, sender `<display name> <address@verified-domain>`" (or B, C, D
with the reason). Once the domain is verified, enabling is configuration only:
set the four variables above plus `BFF_CEREMONIES_ENABLED=true` with the lifetimes
and limits, then run the real-send evidence listed in the release profile.
