# Runbook: key and secret rotation

Status: DRAFT. Not rehearsed. Production concern #157. Single points: SPOF-08, SPOF-09 in
`docs/ops/SPOF_REGISTER.md`.

Plain statement of what is missing, so nobody plans around it:

- **The re-encryption tool for `ENCRYPTION_KEY` does not exist.** The codec says "No rotation or
  re-encryption write path exists here: the ENCRYPTION_KEY rotation ceremony is OPEN under
  OPS-KEYS-001-CUSTODY and backfill is not done"
  (`backend/src/common/encryption-envelope-codec.helper.ts:23-25`). The recorded owner decision
  is "no rotation until a re-encryption procedure exists"
  (`docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md`, OPS-KEYS-001-CUSTODY). Changing
  `ENCRYPTION_KEY` today makes stored data unreadable. `NOT YET POSSIBLE`.
- The key-version API (`POST /security/keys/rotate`) records version metadata only. It does not
  re-encrypt, and does not change the environment secret (section 2).
- There is no procedure that re-encrypts or retires old backup archives when the backup key
  leaks (`docs/ops/RUNBOOKS/PERSONAL_DATA_BREACH.md`, GAP 2). `NOT YET POSSIBLE`.

## 1. What exists, by secret

Names only. Never put a value in a log, a ticket, a shell history or this repository. Boot
checks: `backend/src/app-env-validation.ts:22-27` and `backend/src/config/validated-secrets.ts:21-23`.

| Secret (name) | Used for | Rotation that exists today | Rotation that does not |
|---|---|---|---|
| `ENCRYPTION_KEY` | Root of stored-field encryption, gateway credentials, digest purposes (invitation tokens, onboarding codes, passkey digests, list cursors, grade capabilities: `backend/src/common/purpose-keys.helper.ts:1-30`). Also read by two edge-function readers (`encryption-envelope-codec.helper.ts:12-19`) | None | The whole procedure. `NOT YET POSSIBLE` |
| `SUPABASE_SERVICE_ROLE_KEY` | Backend to provider service calls, and the bearer the file scan-result route accepts (`ServiceRoleBearerGuard`, `backend/src/common/guards/service-role-bearer.guard.ts`) | Regenerate in the provider dashboard, update the host environment, redeploy (`docs/deployment/DEPLOYMENT_GUIDE.md:482-496`) | A zero-downtime overlap. Backend service calls fail between regeneration and redeploy |
| `SUPABASE_JWT_SECRET` and the provider signing keys | Verifying provider tokens. Never an application key root (`validated-secrets.ts:14-17`) | Regenerate in the dashboard: active sessions are invalidated (`DEPLOYMENT_GUIDE.md:489`). `AUTH_JWKS_VALIDATION` defaults to `enforce`, and a restricted runtime refuses to boot in `dual` mode (`backend/src/auth/jwks-validation-flag.helper.ts:29-61`) | Self-host: dependent keys must be regenerated together and no procedure is written (`PERSONAL_DATA_BREACH.md`, open fact 8) |
| `EVENT_FEED_CURSOR_SECRET` | Event feed cursor MAC (`app-env-validation.ts:27`) | Replace and redeploy; outstanding cursors stop verifying | A documented overlap |
| `BFF_SESSION_KEYS`, `BFF_SESSION_ACTIVE_KEY_ID`, `BFF_HANDLE_KEY_<ID>`, `BFF_ENCRYPTION_KEY_<ID>`, `BFF_SUBJECT_REFERENCE_KEY` | Portal session handle and encryption (`backend/src/auth/bff-config.helper.ts:61-126`) | Overlap rotation in code: up to 8 versions, each with two distinct 32-byte base64url keys, one id active (`bff-config.helper.ts:107-126`, `backend/.env.example:107-120`). Owner cadence: every 90 days and at once on suspicion, keep the old id for at least the absolute session lifetime (OPS-KEYS-001-CUSTODY) | The generator command the decision cites, `FIRST_SCHOOL_CUTOVER.md` section 11.1, is not in this repository |
| `CRON_SECRET` | Bearer for scheduled-job routes (`backend/src/common/guards/cron-secret.guard.ts:40-49`) | Change in the host environment and in the scheduler, redeploy | An overlap: both sides must change together or jobs get 401 |
| Webhook signing secrets (tenant) | Provider webhook delivery | One-off command to move plaintext secrets into encrypted rows: `node dist/cli/relocate-webhook-secrets.js --tenant <uuid> --i-understand-local-only` (development or test runtime only, loopback database only: `backend/src/cli/relocate-webhook-secrets.ts:13-27`) | Rotation of a production tenant's webhook secret |
| `RESEND_API_KEY`, SMTP password | Mail | Rotate at the provider, update the host environment, redeploy. See `MAIL_PROVIDER_OUTAGE.md` | A second key live at once (provider dependent) |
| M-Pesa callback allowlist | Payment callbacks | `docs/ops/RUNBOOKS/MPESA_ALLOWLIST_ROTATION.md` | Other payment rails |
| Backup key: `BP_BACKUP_KEY_FILE` (self-host) or the age identity behind `BACKUP_AGE_RECIPIENT` (hosted) | Archive confidentiality | For the hosted path, set a new recipient: later artifacts use the new key (`.github/workflows/backup-database.yml:92-110`) | Re-encrypting or retiring older archives. Self-host key change: no procedure |
| Secrets committed to git history | | `docs/security/SECRET_HISTORY_PURGE.md` | |

## 2. The key-version registry (what it is and is not)

- `GET /security/keys` lists key versions by purpose with state and a fingerprint prefix
  (`backend/src/auth/security-keys-supply-chain.controller.ts:63`).
- `POST /security/keys/rotate` records a pending request and `POST /security/keys/rotations/:id/approve`
  applies it: the active version becomes `DECRYPT_ONLY`, a new `ACTIVE` version is inserted, and
  `key.rotated` is audited (`backend/src/auth/security-key-rotation-apply.helper.ts:15-20`).
  Purposes: field encryption, BFF session custody, passkey material, cursor signing, token
  signing, audit checkpoint, blind index (`backend/src/common/graph-security-keys-supply-chain-policy-helper.ts:43-51`).
- Two people are required: the approver must differ from the requester, both need the operator
  capability with a step-up younger than 5 minutes, and the request must be younger than 24 hours
  (`backend/src/auth/security-key-rotation.service.ts:22-26`). With one operator this is
  `NOT YET POSSIBLE` (SPOF-03).
- It never receives or returns key material (`security-key-rotation.service.ts:27`). The registry
  and the secret in the environment are two separate things. Whether the first release profile
  admits these routes is UNVERIFIED, and round 1 found they validate input before checking
  authority (AZ-R1-03, SEC-054 in the external security lab ledger).

## 3. Procedure: rotate a provider key (service role, mail, SMS)

Trigger: scheduled cadence, a staff departure, or a suspected leak.

1. Open the log. Write T0 (UTC) and the secret name. No values.
2. Create the new key at the provider. Where the provider allows two at once, keep the old one
   live until step 5. Where it does not (service role regeneration), expect a gap.
3. Set the new value in the host's secret store as a Sensitive variable, for the production
   environment only.
4. Redeploy. A Vercel rollback restores the build-time environment, so a later rollback can bring
   an old key back (OPS-KEYS-001-CUSTODY rationale). Before any rollback, check the target
   deployment's environment.
5. Verify (section 6), then revoke the old key at the provider.
6. Record the key id and creation time, never the value.

Rollback: set the previous value back and redeploy, only if the old key is still valid at the
provider. A key you have already revoked cannot be brought back; you must create another.

## 4. Procedure: rotate the BFF session keys by overlap

Trigger: every 90 days (owner cadence), or at once on suspicion.

1. Create a new id (letters and digits, 1 to 32 characters, unique ignoring case) and two new
   random 32-byte values, each encoded as unpadded base64url. The repository has no command for
   this; any secure random source works and the values must be distinct from every other key
   (`bff-config.helper.ts:107-126`).
2. Set `BFF_HANDLE_KEY_<NEWID>` and `BFF_ENCRYPTION_KEY_<NEWID>` (id upper-cased).
3. Add the new id to `BFF_SESSION_KEYS` (comma list, at most 8) and set
   `BFF_SESSION_ACTIVE_KEY_ID` to the new id. Keep the old id listed.
4. Redeploy. The boot check refuses an invalid list, a missing key, or an active id that is not
   listed (`bff-config.helper.ts:112-118`): a refused boot is the signal.
5. After at least the absolute session lifetime has passed, and no rollback target predates the
   addition, remove the old id and its two variables, and redeploy.
6. On suspicion rather than schedule: do the same, then end every session
   (`SECURITY_INCIDENT_RESPONSE.md` section 2) so sessions made under the old key are gone.

Rollback: set the previous active id and redeploy, while the old key is still listed.

## 5. Procedure: `ENCRYPTION_KEY`

`NOT YET POSSIBLE`. Do not change it. What you can do today:

1. Custody: one copy in the password manager and one sealed offline copy, made before first use
   (OPS-KEYS-001-CUSTODY). Nothing in the repository shows this was done.
2. If you believe it leaked, treat it as an incident (`SECURITY_INCIDENT_RESPONSE.md`) and keep
   the key in place until engineering delivers a re-encryption tool with a dry run, a row-count
   reconciliation and a rollback. That tool is the work item.
3. Minimum scope of the missing tool, from the code: stored gateway credentials
   (`backend/src/integrations/integrations-credentials.service.ts:159`), settings communication
   credentials (`backend/src/settings/settings-comms.service.ts:21`), contact-change and passkey
   material (`backend/src/identity/identity-contact-change-crypto.helper.ts`,
   `backend/src/auth/passkey-crypto.helper.ts`), the six digest purposes, and the two edge-function
   readers. The edge readers decode the legacy format only, which is why the envelope write is off
   (`encryption-envelope-codec.helper.ts:13-20`). `PURPOSE_KEY_LEGACY_DIGEST_UNTIL` bounds the
   overlap for digests and is closed by default (`app-env-validation.ts:28-30`).

## 6. Verification after any rotation

- `GET /api/v1/health/detailed` healthy (`backend/src/common/health.controller.ts:50`).
- The backend boots: a missing or malformed secret refuses boot and names the variable only
  (`validated-secrets.ts:9-14`).
- Sign in once, and read one list page.
- For `CRON_SECRET`: one manual job run returns 200 (`CRON_FAILURE.md` section 5).
- For a mail key: one recovery mail arrives (`MAIL_PROVIDER_OUTAGE.md` section 5).
- Old key refused at the provider (the provider's own test, not repository tooling).
- Launch-day rotation after the 2026-06 history leak is an owner action: `docs/ops/LAUNCH_PACKET.md`
  row 36, `INV-SEC-086`.
