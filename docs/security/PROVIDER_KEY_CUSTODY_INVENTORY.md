# Provider and service key custody inventory

Feature 80 FR-008 and FR-023; security start-now item 11. Names only. No value
or fingerprint belongs here, and none was read to write it. Taken from the
committed source at `44978dfb4c4b83b59349aa9ee7ee3e0e8043f573`; the sections outside
`backend/` were rechecked at `663dc5a435`. It records what
the repository names, not what is installed in any account, host or store.

## What is checked and what is not

| Scope | Record | Checked |
|-------|--------|---------|
| Backend core keys | `backend/src/common/secret-inventory.ts` | `secret-inventory.spec.ts` |
| Every other secret-shaped name the backend templates declare or its source reads | `backend/src/common/provider-key-census.ts` | `provider-key-census.spec.ts` fails on a missing, stale or wrongly read row |
| Edge, CI, self-host and backup, and local or legacy template names (outside `backend/`) | this file | `scripts/check-provider-key-custody.mjs` (FR-024) fails on an unrecorded or stale name in its own section, and on a missing section or empty scan |
| Deploy and operator scripts, other Compose files and container entrypoints | this file | the same check (INV-SEC-290) |
| Native release signing names (`key.properties`) | this file | **Nothing checks it** |

Custodian for every production row is the platform owner and the delegated
operator (OPS-KEYS-001-CUSTODY). Unless a row says otherwise, **no owner record
sets a rotation cadence** (rotate at once on suspicion), and whether short-lived
tokens can replace the key has not been assessed. Compromise recovery is the
`leaked secret` runbook: revoke, rotate, rebuild, redeploy, invalidate sessions.

## Edge functions (`supabase/functions`)

Store: Supabase secrets. The Edge compose profile is off by default.

| Names | Issuer | Use |
|-------|--------|-----|
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase | Service-role access; see the backend core row |
| `SUPABASE_ANON_KEY`, `SUPABASE_PUBLISHABLE_KEY`, `STRIPE_PUBLISHABLE_KEY` | Supabase, Stripe | Public by provider contract, not secrets |
| `ENCRYPTION_KEY`, `CRON_SECRET` | BrightPath | Shared with the backend; rotate both sides together |
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` | Stripe | Collection and callback signature |
| `MPESA_CONSUMER_KEY`, `MPESA_CONSUMER_SECRET`, `MPESA_PASSKEY`, `MPESA_WEBHOOK_SECRET` | Safaricom Daraja, BrightPath | Payment initiation and callback |
| `MTN_API_KEY`, `MTN_SUBSCRIPTION_KEY` | MTN Mobile Money | Callback verification |
| `AIRTEL_CLIENT_SECRET`, `AIRTEL_WEBHOOK_SECRET` | Airtel Money | Payment initiation and callback verification |
| `WHATSAPP_API_KEY`, `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_APP_SECRET`, `WHATSAPP_VERIFY_TOKEN` | Meta | WhatsApp send and webhook |
| `AFRICASTALKING_API_KEY`, `INFOBIP_API_KEY` | Africa's Talking, Infobip | SMS |
| `RESEND_API_KEY`, `SENDGRID_API_KEY`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY` | Resend, SendGrid, AWS | Email |
| `WEBHOOK_HMAC_SECRET` | BrightPath | Notification processing |

## CI and release (GitHub)

Store: GitHub Actions secrets, readable by any job the workflow grants them.

| Names | Issuer | Use |
|-------|--------|-----|
| `GITHUB_TOKEN` | GitHub, per job | Already short-lived |
| `BRANCH_GOVERNANCE_TOKEN` | GitHub | Branch protection check |
| `PR_SPEC_APP_PRIVATE_KEY` | GitHub App | Pull request spec contract |
| `VERCEL_TOKEN` | Vercel | Deployment (`VERCEL_ORG_ID` and `VERCEL_PROJECT_ID` are identifiers) |
| `SUPABASE_ACCESS_TOKEN`, `SUPABASE_DB_PASSWORD` | Supabase | Schema validation |
| `DATABASE_URL` | Supabase | Database backup job |
| `PROD_SUPABASE_KEY`, `STAGING_SUPABASE_KEY` | Supabase | Deploy jobs; which key class each holds is not recorded |
| `SLACK_WEBHOOK` | Slack | Deploy notices; the URL is the credential |
| `SENTRY_DSN` | Sentry | Mobile release build |
| `SUPABASE_ANON_KEY` | Supabase | Mobile build and release jobs; public by provider contract, not a secret |
| `KEYSTORE_BASE64`, `KEYSTORE_PASSWORD`, `KEY_ALIAS`, `KEY_PASSWORD` | Owner | Android release signing. Losing the keystore blocks app updates |

## Native release signing

`apps/flutter/android/key.properties` (not committed) names `storeFile`,
`storePassword`, `keyAlias` and `keyPassword`. iOS signing material, Play and App
Store account keys, and release-authority signing keys are owner-held; see
`KEY_CUSTODY.md`.

## Backup

| Names | Store | Use |
|-------|-------|-----|
| `BACKUP_AGE_RECIPIENT` | GitHub variable (public key) | Encrypts the CI database dump |
| age identity (private half of the above) | Owner, offline | Restore only; loss makes CI dumps unreadable |
| `BP_BACKUP_KEY_FILE` | Mode-600 file on the host, copy stored off-box | Hourly dump passphrase |
| rclone remote credentials | rclone configuration on the host | Two offsite destinations |
| `WALG_LIBSODIUM_KEY`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY` | WAL-G environment on the host | Point-in-time recovery path, not yet wired |

## Self-host stack (`deploy/selfhost`)

Store: the host's Compose environment file. `generate-secrets.sh` creates
`POSTGRES_PASSWORD`, `JWT_SECRET`, `ANON_KEY`, `SERVICE_ROLE_KEY`,
`DASHBOARD_PASSWORD`, `ENCRYPTION_KEY`, `EVENT_FEED_CURSOR_SECRET`,
`AUTH_CEREMONY_HASH_KEY`, `CRON_SECRET`, `S3_PROTOCOL_ACCESS_KEY_ID`,
`S3_PROTOCOL_ACCESS_KEY_SECRET`, `JWT_KEYS` (**holds the Auth EC signing private
key**) and `JWT_JWKS` (never publish: it includes the legacy HMAC verifier). The
Compose file also reads `SERVICE_ROLE_KEY_ASYMMETRIC`, `ANON_KEY_ASYMMETRIC` and
`SUPABASE_SECRET_KEY`, which the generator does not create.

The operator supplies `CLOUDFLARE_TUNNEL_TOKEN`, `SMTP_PASS`, `RESEND_API_KEY`,
`SENTRY_DSN`, `AUTH_HOOK_SECRET`, `MFA_BACKUP_CODE_HMAC_KEY`,
`BFF_SUBJECT_REFERENCE_KEY`, `SYSTEM_EMAIL_FINGERPRINT_KEY` and the storage
credentials `S3_ACCESS_KEY_ID` and `S3_SECRET_ACCESS_KEY`. Operator scripts also
read `SUPABASE_PUBLISHABLE_KEY`, public by provider contract. `GOTRUE_*`, `PGRST_JWT_SECRET` and the `SUPABASE_*` names in
the Compose file are other names for the values above.

## Deploy scripts, other Compose files and entrypoints

Root and `monitoring/` Compose files, `monitoring/deploy.sh`, operator scripts
and `apps/portal/docker-entrypoint.sh`. Custodian and rotation as stated above.

| Names | Issuer | Store | Use |
|-------|--------|-------|-----|
| `GRAFANA_ADMIN_PASSWORD` | Operator | Shell or mode-600 `.env` beside the Compose file | Grafana administrator sign-in |
| `REDIS_PASSWORD`, `MEILISEARCH_MASTER_KEY` | Operator | Shell or mode-600 `.env` beside the Compose file | Redis and Meilisearch in the root Compose stack |
| `SMTP_PASSWORD` | Mail provider | `monitoring/.env`, mode 600 | Grafana alert mail |
| `UPTIMEROBOT_API_KEY` | UptimeRobot | Operator shell for the run | `setup-monitoring.sh` |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase | Operator shell for the run | `backend/scripts/fix_role_curl.sh` |
| `SUPABASE_ANON_KEY` (public), `SENTRY_DSN` | Supabase, Sentry | Operator shell for the run | `build-android-release.sh` |
| `KEY_ALIAS` | Owner | `key.properties` | An alias name set by `generate-android-keystore.sh` |

## Local, test and legacy templates

Store: an uncommitted `.env` file or shell on the developer machine.

`supabase/config.toml` reads, for the local Supabase CLI only,
`OPENAI_API_KEY`, `SUPABASE_AUTH_SMS_TWILIO_AUTH_TOKEN`,
`SUPABASE_AUTH_EXTERNAL_APPLE_SECRET`, `S3_ACCESS_KEY` and `S3_SECRET_KEY`.

Practice-release owner key files (`OWNER_*_KEY_FILE`, `PRACTICE_*`) and
`SYNTH_*` seed passwords are disposable test material and must never reach a
production or pilot store. The load tests take `TOKEN`, a Supabase access token
for a test target; keep it out of the repository.

The root templates (`.env.example`, `.env.payment.example`,
`.env.vercel.example`) name these placeholders. They are recorded so a new one
cannot appear unnoticed; a listing here does not show that anything reads it.
No reader was found in the backend or Edge sources for `TWILIO_AUTH_TOKEN`,
`AFRICAS_TALKING_API_KEY` or the `MPESA_*_PROD` names.

- Payments: `MPESA_CONSUMER_KEY`, `MPESA_CONSUMER_SECRET`, `MPESA_PASSKEY`,
  `MPESA_WEBHOOK_SECRET`, `MPESA_CONSUMER_KEY_PROD`,
  `MPESA_CONSUMER_SECRET_PROD`, `MPESA_PASSKEY_PROD`, `AIRTEL_CLIENT_SECRET`,
  `MTN_API_KEY`, `MTN_SUBSCRIPTION_KEY`, `STRIPE_SECRET_KEY`,
  `STRIPE_WEBHOOK_SECRET`, `STRIPE_PUBLISHABLE_KEY` (public).
- Messaging: `AFRICAS_TALKING_API_KEY`, `AFRICASTALKING_API_KEY`,
  `TWILIO_AUTH_TOKEN`, `RESEND_API_KEY`, `SENDGRID_API_KEY`,
  `WHATSAPP_ACCESS_TOKEN`.
- Supabase: `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_ANON_KEY` (public).

## Open owner decisions

1. Rotation cadence for provider, CI, Edge, backup and self-host keys.
2. Which providers' keys can be replaced by short-lived or federated tokens
   (start with `VERCEL_TOKEN`, AWS and Supabase access).
3. The secrets manager and its custodians. Nothing here migrates custody.
4. `BFF_PROVIDER_API_KEY` is named by OPS-KEYS-001-CUSTODY but declared by no
   backend template and read by no backend source.
5. `JWT_SECRET` and `SUPABASE_SERVICE_KEY` are declared by `backend/.env.example`
   and read by no backend source: retire them or record a reader.
